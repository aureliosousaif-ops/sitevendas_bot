"""Fluxos de pagamento: cobrança, sincronização com o provedor e reembolso."""
import logging
import uuid
from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from accounts.models import notify, notify_admins
from core.api import Conflict
from core.audit import audit
from sales import services as sales
from sales.models import Order

from .mercadopago import Client, MercadoPagoError, NotConfigured
from .models import ZERO, Payment, Refund

logger = logging.getLogger("nickzinha.payments")

PIX_MINUTES = 30
SYNC_INTERVAL = timedelta(seconds=10)
Status = Payment.Status
PROVIDER_STATUS = {
    "pending": Status.PENDING,
    "in_process": Status.IN_PROCESS,
    "in_mediation": Status.IN_PROCESS,
    "authorized": Status.IN_PROCESS,
    "approved": Status.APPROVED,
    "rejected": Status.REJECTED,
    "cancelled": Status.CANCELLED,
    "refunded": Status.REFUNDED,
    "charged_back": Status.CHARGED_BACK,
}


class SyncError(Exception):
    """Pagamento do provedor que não pode ser aplicado (erro permanente)."""


def notification_url() -> str | None:
    base = settings.PUBLIC_API_URL
    return f"{base}/api/payments/webhooks/mercadopago/" if base.startswith("https://") else None


# ---------------------------------------------------------------- cobrança
def pay_order(order: Order, method: str) -> Payment:
    if sales.expire_order_if_stale(order) or order.status not in Order.PAYABLE:
        raise Conflict("Este pedido não está disponível para pagamento.")
    if order.coupon and (reason := sales.coupon_unusable_reason(order.coupon, check_uses=False)):
        raise Conflict(f"{reason} Cancele o pedido e crie um novo.")
    client = Client.from_settings()
    payment = _pay_pix(client, order) if method == Payment.Method.PIX else _pay_checkout(client, order)
    Order.objects.filter(pk=order.pk, status=Order.Status.PENDING).update(
        status=Order.Status.AWAITING, updated_at=timezone.now()
    )
    return payment


def _pending_pix(order: Order) -> Payment:
    """Devolve o Pix em aberto do pedido ou reserva um novo (chave determinística)."""
    current = (
        Payment.objects.filter(order=order, method=Payment.Method.PIX, status__in=Payment.OPEN)
        .filter(pix_expires_at__gt=timezone.now())
        .first()
    )
    if current:
        return current
    attempt = Payment.objects.filter(order=order, method=Payment.Method.PIX).count() + 1
    key = f"pix-{order.uuid}-{attempt}"
    try:
        with transaction.atomic():
            return Payment.objects.create(
                order=order,
                method=Payment.Method.PIX,
                amount=order.total,
                idempotency_key=key,
                pix_expires_at=timezone.now() + timedelta(minutes=PIX_MINUTES),
            )
    except IntegrityError:  # requisição concorrente reservou a mesma tentativa
        return Payment.objects.get(idempotency_key=key)


def _pay_pix(client: Client, order: Order) -> Payment:
    with transaction.atomic():
        Order.objects.select_for_update().get(pk=order.pk)
        payment = _pending_pix(order)
    if payment.provider_payment_id:
        return payment
    body = {
        "transaction_amount": float(order.total),
        "payment_method_id": "pix",
        "description": f"{order.bot_name} - {order.plan_name} ({order.number})",
        "external_reference": str(order.uuid),
        "payer": {"email": order.user.email},
        "date_of_expiration": payment.pix_expires_at.isoformat(timespec="milliseconds"),
    }
    if url := notification_url():
        body["notification_url"] = url
    try:
        data = client.create_payment(body, payment.idempotency_key)
    except MercadoPagoError as exc:
        if exc.is_definitive:  # libera uma nova tentativa com outra chave
            Payment.objects.filter(pk=payment.pk, provider_payment_id=None).update(status=Status.REJECTED)
        raise
    transaction_data = (data.get("point_of_interaction") or {}).get("transaction_data") or {}
    Payment.objects.filter(pk=payment.pk).update(
        provider_payment_id=str(data["id"]),
        pix_qr_code=transaction_data.get("qr_code") or "",
        pix_qr_code_base64=transaction_data.get("qr_code_base64") or "",
        pix_ticket_url=transaction_data.get("ticket_url") or "",
        updated_at=timezone.now(),
    )
    logger.info("pix_created order=%s payment=%s provider_id=%s", order.number, payment.pk, data["id"])
    try:
        apply_provider_payment(data)
    except SyncError as exc:
        logger.error("pix_response_not_applied order=%s error=%s", order.number, exc)
    payment.refresh_from_db()
    return payment


def _checkout_expiration(order: Order):
    limit = order.created_at + timedelta(hours=Order.EXPIRY_HOURS)
    if order.coupon and order.coupon.valid_until:
        limit = min(limit, order.coupon.valid_until)
    return limit


def _pay_checkout(client: Client, order: Order) -> Payment:
    order.refresh_from_db(fields=["preference_id", "checkout_url"])
    if not order.checkout_url:
        back = f"{settings.PUBLIC_SITE_URL}/checkout/{order.uuid}/status"
        body = {
            "items": [
                {
                    "id": str(order.plan_id),
                    "title": f"{order.bot_name} - {order.plan_name}",
                    "quantity": 1,
                    "currency_id": "BRL",
                    "unit_price": float(order.total),
                }
            ],
            "payer": {"email": order.user.email},
            "external_reference": str(order.uuid),
            "back_urls": {"success": back, "failure": back, "pending": back},
            # O link não pode ser pago depois que o pedido expira ou o cupom vence.
            "expires": True,
            "expiration_date_to": _checkout_expiration(order).isoformat(timespec="milliseconds"),
        }
        if back.startswith("https://"):  # o MP rejeita auto_return com URL local
            body["auto_return"] = "approved"
        if url := notification_url():
            body["notification_url"] = url
        data = client.create_preference(body, f"pref-{order.uuid}")
        if not data.get("init_point"):
            raise MercadoPagoError()
        order.preference_id, order.checkout_url = str(data.get("id", "")), data["init_point"]
        order.save(update_fields=["preference_id", "checkout_url", "updated_at"])
    with transaction.atomic():
        Order.objects.select_for_update().get(pk=order.pk)
        payment = Payment.objects.filter(
            order=order, method=Payment.Method.CHECKOUT, status=Status.PENDING, provider_payment_id=None
        ).first()
        if payment is None:
            payment = Payment.objects.create(
                order=order, method=Payment.Method.CHECKOUT, amount=order.total, checkout_url=order.checkout_url
            )
    return payment


# ---------------------------------------------------------------- sincronização
def sync_payment_from_provider(provider_payment_id: str) -> Payment:
    """Consulta o MP (fonte da verdade) e aplica o estado localmente."""
    data = Client.from_settings().get_payment(str(provider_payment_id))
    if str(data.get("id")) != str(provider_payment_id):
        raise SyncError("Resposta do provedor com id divergente.")
    return apply_provider_payment(data)


def _order_for(data: dict) -> Order:
    try:
        reference = uuid.UUID(str(data.get("external_reference")))
    except ValueError as exc:
        raise SyncError("external_reference ausente ou inválido.") from exc
    order = Order.objects.select_for_update().filter(uuid=reference).first()
    if order is None:
        raise SyncError("Pedido não encontrado para external_reference.")
    return order


def _claim_payment(order: Order, data: dict) -> Payment:
    provider_id = str(data["id"])
    payment = Payment.objects.filter(provider_payment_id=provider_id).first()
    if payment:
        if payment.order_id != order.pk:
            raise SyncError("Pagamento já vinculado a outro pedido.")
        return payment
    unclaimed = Payment.objects.filter(order=order, provider_payment_id=None, status=Status.PENDING)
    is_pix = data.get("payment_method_id") == "pix"
    payment = (is_pix and unclaimed.filter(method=Payment.Method.PIX).first()) or unclaimed.filter(
        method=Payment.Method.CHECKOUT
    ).first()
    if not payment:
        method = Payment.Method.CHECKOUT if order.preference_id or not is_pix else Payment.Method.PIX
        payment = Payment(order=order, method=method, amount=order.total, checkout_url=order.checkout_url)
    payment.provider_payment_id = provider_id
    return payment


def apply_provider_payment(data: dict) -> Payment:
    try:
        amount = Decimal(str(data.get("transaction_amount"))).quantize(Decimal("0.01"))
        refunded = Decimal(str(data.get("transaction_amount_refunded") or 0)).quantize(Decimal("0.01"))
    except InvalidOperation as exc:
        raise SyncError("Valor inválido retornado pelo provedor.") from exc
    status = PROVIDER_STATUS.get(data.get("status"))
    if status is None:
        raise SyncError("Status de pagamento desconhecido.")

    with transaction.atomic():
        order = _order_for(data)
        if amount != order.total or data.get("currency_id", "BRL") != "BRL":
            logger.error("amount_mismatch order=%s expected=%s got=%s", order.number, order.total, amount)
            raise SyncError("Valor do pagamento diverge do total do pedido.")
        payment = _claim_payment(order, data)
        previous = payment.status

        # Não regredir estados finais (respostas antigas ou fora de ordem).
        if previous in (Status.REFUNDED, Status.CHARGED_BACK):
            status = previous
        elif previous == Status.APPROVED and status not in (Status.REFUNDED, Status.CHARGED_BACK):
            status = Status.APPROVED

        was_approved = payment.approved_at is not None
        money_received = status in (Status.APPROVED, Status.REFUNDED, Status.CHARGED_BACK) and (
            status == Status.APPROVED or was_approved or bool(data.get("date_approved"))
        )
        first_approval = money_received and not was_approved
        if first_approval:
            payment.approved_at = parse_datetime(data.get("date_approved") or "") or timezone.now()
            payment.is_duplicate = order.paid_at is not None
        payment.status = status
        payment.refunded_amount = max(payment.refunded_amount, min(refunded, payment.amount))
        if status == Status.REFUNDED:
            payment.refunded_amount = payment.amount
        payment.save()

        if first_approval and payment.is_duplicate:
            _flag_duplicate(order, payment)
        elif first_approval and status == Status.APPROVED:
            if order.status in (Order.Status.CANCELLED, Order.Status.EXPIRED):
                notify_admins(
                    "Pagamento em pedido encerrado",
                    f"O pedido {order.number} estava {order.get_status_display().lower()} e recebeu pagamento.",
                )
            sales.fulfill_order(order)

        if money_received and not payment.is_duplicate:
            _apply_refund_state(order, payment)
        elif previous != status and status in (Status.REJECTED, Status.CANCELLED) and order.status in Order.PAYABLE:
            notify(
                order.user,
                "Pagamento não concluído",
                f"O pagamento do pedido {order.number} não foi aprovado. Você pode tentar novamente.",
                "payment",
                f"/checkout/{order.uuid}/status",
            )
            notify_admins("Pagamento recusado", f"O pagamento do pedido {order.number} não foi aprovado.", "/admin/pagamentos")
    if previous != status:
        logger.info("payment_status order=%s payment=%s from=%s to=%s", order.number, payment.pk, previous, status)
    return payment


def _apply_refund_state(order: Order, payment: Payment) -> None:
    if payment.status in (Status.REFUNDED, Status.CHARGED_BACK):
        sales.revoke_order(order)
    elif payment.refunded_amount > ZERO and order.status == Order.Status.PAID:
        order.status = Order.Status.PARTIALLY_REFUNDED
        order.save(update_fields=["status", "updated_at"])


def _flag_duplicate(order: Order, payment: Payment) -> None:
    logger.warning("duplicate_payment order=%s payment=%s", order.number, payment.pk)
    audit(None, "duplicate_payment", payment, {"order": order.number, "amount": str(payment.amount)})
    notify_admins(
        "Pagamento duplicado",
        f"O pedido {order.number} recebeu um segundo pagamento aprovado. Faça o reembolso pelo painel.",
        "/admin/pagamentos",
    )


def sync_order(order: Order) -> None:
    """Sincroniza os pagamentos em aberto de um pedido. Erros são apenas registrados."""
    try:
        client = Client.from_settings()
        open_payments = list(order.payments.filter(status__in=Payment.OPEN))
        ids = {p.provider_payment_id for p in open_payments if p.provider_payment_id}
        if any(not p.provider_payment_id and p.method == Payment.Method.CHECKOUT for p in open_payments):
            ids |= {str(item["id"]) for item in client.search_payments(str(order.uuid)) if item.get("id")}
    except (MercadoPagoError, NotConfigured) as exc:
        logger.warning("sync_failed order=%s error=%s", order.number, type(exc).__name__)
        return
    for provider_id in sorted(ids):
        try:
            sync_payment_from_provider(provider_id)
        except (MercadoPagoError, NotConfigured, SyncError, IntegrityError) as exc:
            logger.warning("sync_failed order=%s provider_id=%s error=%s", order.number, provider_id, exc)


def sync_order_if_due(order: Order) -> bool:
    """Sincronização do GET do pedido, limitada a uma a cada 10 s."""
    if not any(p.status in Payment.OPEN for p in order.payments.all()):
        return False
    now = timezone.now()
    claimed = (
        Order.objects.filter(pk=order.pk)
        .filter(Q(last_synced_at=None) | Q(last_synced_at__lte=now - SYNC_INTERVAL))
        .update(last_synced_at=now)
    )
    if claimed:
        sync_order(order)
    return bool(claimed)


# ---------------------------------------------------------------- reembolso
@transaction.atomic
def refund_payment(payment_id: int, amount: Decimal | None, actor) -> Refund:
    payment = Payment.objects.get(pk=payment_id)
    order = Order.objects.select_for_update().get(pk=payment.order_id)
    payment = Payment.objects.select_for_update().get(pk=payment_id)
    if payment.status != Status.APPROVED or not payment.provider_payment_id:
        raise Conflict("Somente pagamentos aprovados podem ser reembolsados.")
    remaining = payment.amount - payment.refunded_amount
    value = remaining if amount is None else amount
    if value <= ZERO or value > remaining:
        raise Conflict(f"Valor de reembolso inválido. Disponível: R$ {remaining:.2f}.")
    # Determinística: repetir a mesma operação não reembolsa duas vezes.
    key = f"refund-{payment.pk}-{payment.refunded_amount:.2f}-{value:.2f}"
    full = value == payment.amount
    data = Client.from_settings().refund(payment.provider_payment_id, None if full else value, key)
    if data.get("status") in ("rejected", "cancelled"):
        raise Conflict("O Mercado Pago recusou o reembolso.")
    refund = Refund.objects.create(
        payment=payment,
        amount=value,
        status=data.get("status") or "approved",
        provider_refund_id=str(data["id"]) if data.get("id") else None,
        idempotency_key=key,
        created_by=actor,
    )
    payment.refunded_amount += value
    if payment.refunded_amount >= payment.amount:
        payment.status = Status.REFUNDED
    payment.save(update_fields=["refunded_amount", "status", "updated_at"])
    if not payment.is_duplicate:
        _apply_refund_state(order, payment)
    logger.info("refund_created order=%s payment=%s amount=%s", order.number, payment.pk, value)
    return refund
