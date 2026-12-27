"""Regras de preço, cupom, criação e cumprimento de pedidos."""
import calendar
from datetime import datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from accounts.models import notify, notify_admins
from catalog.models import Plan

from .models import ZERO, Coupon, Order, Subscription

MIN_CHARGE = Decimal("1.00")
CENT = Decimal("0.01")
MONTHS = {Plan.Period.MONTHLY: 1, Plan.Period.QUARTERLY: 3, Plan.Period.YEARLY: 12}


class CouponError(Exception):
    pass


def coupon_unusable_reason(coupon: Coupon, check_uses: bool = True) -> str:
    now = timezone.now()
    if not coupon.is_active:
        return "Cupom inativo."
    if coupon.valid_from and now < coupon.valid_from:
        return "Cupom ainda não está válido."
    if coupon.valid_until and now > coupon.valid_until:
        return "Cupom expirado."
    if check_uses and coupon.max_uses is not None and coupon.used_count >= coupon.max_uses:
        return "Cupom esgotado."
    return ""


def apply_coupon(price: Decimal, code: str) -> tuple[Coupon | None, Decimal, Decimal]:
    """Devolve (cupom, desconto, total). Levanta CouponError se inválido."""
    code = (code or "").strip().upper()
    if not code:
        return None, ZERO, price
    coupon = Coupon.objects.filter(code=code).first()
    if coupon is None:
        raise CouponError("Cupom não encontrado.")
    if reason := coupon_unusable_reason(coupon):
        raise CouponError(reason)
    if price < coupon.min_order_value:
        raise CouponError(f"Cupom exige pedido mínimo de R$ {coupon.min_order_value:.2f}.")
    if coupon.discount_type == Coupon.DiscountType.PERCENT:
        discount = (price * min(coupon.value, Decimal(100)) / 100).quantize(CENT, ROUND_HALF_UP)
    else:
        discount = coupon.value
    total = max(price - discount, ZERO)
    if ZERO < total < MIN_CHARGE:
        total = MIN_CHARGE
    return coupon, price - total, total


def active_plan(plan_id: int) -> Plan | None:
    return Plan.objects.select_related("bot").filter(pk=plan_id, is_active=True, bot__is_active=True).first()


def money_br(value: Decimal) -> str:
    return f"R$ {value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


class PriceError(Exception):
    """Dias ou valor fora do permitido. field diz qual campo do pedido corrigir."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field


def coins_price(plan: Plan, packs: int | None) -> tuple[Decimal, int]:
    """Plano de moedas: (valor, moedas). O valor é pacotes × preço do pacote."""
    if not packs or packs < plan.min_days:
        raise PriceError("packs", f"Escolha pelo menos {plan.min_days * Plan.COINS_PER_PACK:,} moedas.".replace(",", "."))
    if packs > Plan.MAX_PACKS:
        raise PriceError("packs", f"O máximo é {Plan.MAX_PACKS * Plan.COINS_PER_PACK:,} moedas por pedido.".replace(",", "."))
    return (plan.price * packs).quantize(Decimal("0.01")), packs * Plan.COINS_PER_PACK


def plan_price(plan: Plan, days: int | None = None, amount: Decimal | None = None) -> tuple[Decimal, int | None]:
    """Valor do pedido calculado no servidor: (preço, dias). Nunca confia em valor vindo da tela sem conferir."""
    if plan.billing_period == Plan.Period.DAILY:
        if not days or days < plan.min_days:
            raise PriceError("days", f"Escolha pelo menos {plan.min_days} dias.")
        if days > Plan.MAX_DAYS:
            raise PriceError("days", f"O máximo é {Plan.MAX_DAYS} dias por pedido.")
        return (plan.price * days).quantize(Decimal("0.01")), days
    if plan.billing_period == Plan.Period.SUPPORT:
        if amount is None or amount < plan.price:
            raise PriceError("amount", f"O valor mínimo é R$ {plan.price:.2f}.".replace(".", ","))
        if amount > Plan.MAX_SUPPORT:
            raise PriceError("amount", f"O valor máximo é R$ {Plan.MAX_SUPPORT:.2f}.".replace(".", ","))
        return amount.quantize(Decimal("0.01")), None
    return plan.price, None


@transaction.atomic
def create_order(
    user, plan: Plan, coupon_code: str = "", activation_whatsapp: str = "",
    days: int | None = None, amount: Decimal | None = None, renews: Subscription | None = None,
    packs: int | None = None,
) -> tuple[Order, bool]:
    coins = None
    if plan.billing_period == Plan.Period.COINS:
        unit_price, coins = coins_price(plan, packs)
        days = None
    else:
        unit_price, days = plan_price(plan, days, amount)
    if plan.billing_period == Plan.Period.SUPPORT:
        coupon_code = ""  # apoio não aceita cupom
    coupon, discount, total = apply_coupon(unit_price, coupon_code)
    existing = Order.objects.filter(
        user=user,
        plan=plan,
        status=Order.Status.PENDING,
        coupon=coupon,
        unit_price=unit_price,
        days=days,
        coins=coins,
        total=total,
        renews=renews,
        created_at__gte=timezone.now() - timedelta(minutes=30),
    ).first()
    if existing:
        if existing.activation_whatsapp != activation_whatsapp:
            existing.activation_whatsapp = activation_whatsapp
            existing.save(update_fields=["activation_whatsapp", "updated_at"])
        return existing, False
    if coupon:
        # Reserva o uso já na criação, com o cupom travado: impede ultrapassar max_uses com
        # vários pedidos pendentes. O uso é devolvido se o pedido for cancelado ou expirar.
        locked = Coupon.objects.select_for_update().get(pk=coupon.pk)
        if reason := coupon_unusable_reason(locked):
            raise CouponError(reason)
        Coupon.objects.filter(pk=coupon.pk).update(used_count=F("used_count") + 1)
    order = Order.objects.create(
        user=user,
        plan=plan,
        coupon=coupon,
        coupon_code=coupon.code if coupon else "",
        activation_whatsapp=activation_whatsapp,
        bot_name=plan.bot.name,
        bot_slug=plan.bot.slug,
        plan_name=plan.name,
        billing_period=plan.billing_period,
        unit_price=unit_price,
        days=days,
        coins=coins,
        discount=discount,
        total=total,
        renews=renews,
    )
    # Renovação: o cliente acabou de pedir; o aviso dele vem quando o Pix for pago.
    if renews is None and plan.billing_period != Plan.Period.SUPPORT:
        notify(user, "Pedido criado", f"Pedido {order.number} ({order.bot_name}) aguardando pagamento.", "order", f"/checkout/{order.uuid}")
    notify_admins("Novo pedido", f"{user.name or user.email} criou o pedido {order.number}: {order.bot_name}, {money_br(total)}.", "/admin/pedidos")
    if total == ZERO:  # cupom de 100%: não há o que cobrar
        order = Order.objects.select_for_update().get(pk=order.pk)
        fulfill_order(order)
    return order, True


def add_months(value: datetime, months: int) -> datetime:
    index = value.month - 1 + months
    year, month = value.year + index // 12, index % 12 + 1
    return value.replace(year=year, month=month, day=min(value.day, calendar.monthrange(year, month)[1]))


class RenewError(Exception):
    pass


def renewal_blocker(sub: Subscription) -> str:
    """Motivo de a contratação não poder ser renovada pelo site ("" = pode)."""
    if sub.status not in Subscription.RENEWABLE_STATUSES:
        return "Esta contratação não pode ser renovada pelo site. Fale com o suporte."
    if sub.order.billing_period not in Subscription.RENEWABLE_PERIODS:
        return "Este plano não tem renovação."
    if active_plan(sub.order.plan_id) is None:
        return "Este plano não está mais à venda. Escolha outro na página do bot."
    return ""


@transaction.atomic
def renew_subscription(user, sub: Subscription) -> tuple[Order, bool]:
    """Pedido de renovação com o mesmo plano (e os mesmos dias, no plano por dia), pelo preço atual."""
    # Trava a contratação: dois cliques ao mesmo tempo não geram dois pedidos.
    sub = Subscription.objects.select_for_update().select_related("order").get(pk=sub.pk)
    if reason := renewal_blocker(sub):
        raise RenewError(reason)
    open_order = (
        Order.objects.filter(renews=sub, status__in=Order.PAYABLE, created_at__gte=timezone.now() - timedelta(hours=Order.EXPIRY_HOURS))
        .order_by("-created_at")
        .first()
    )
    if open_order:
        return open_order, False
    plan = active_plan(sub.order.plan_id)
    days = sub.order.days if plan.billing_period == Plan.Period.DAILY else None
    if days is not None:
        days = max(days, plan.min_days)
    try:
        return create_order(user, plan, activation_whatsapp=sub.order.activation_whatsapp, days=days, renews=sub)
    except PriceError as exc:
        raise RenewError(f"{exc} Escolha o plano na página do bot.") from exc


def period_end(order: Order, start: datetime) -> datetime | None:
    if order.billing_period == Plan.Period.DAILY and order.days:
        return start + timedelta(days=order.days)
    months = MONTHS.get(order.billing_period)
    return add_months(start, months) if months else None


def _fulfill_renewal(order: Order, now: datetime) -> None:
    sub = Subscription.objects.select_for_update().select_related("bot").get(pk=order.renews_id)
    # Pagou antes de vencer: soma a partir do vencimento, sem perder dias.
    start = max(sub.expires_at, now) if sub.expires_at else now
    sub.expires_at = period_end(order, start)
    sub.expiry_reminded_at = None
    fields = ["expires_at", "expiry_reminded_at"]
    if sub.status == Subscription.Status.EXPIRED:
        sub.status = Subscription.Status.ACTIVE
        fields.append("status")
    sub.save(update_fields=fields)
    until = timezone.localtime(sub.expires_at).strftime("%d/%m/%Y")
    notify(order.user, "Plano renovado", f"{sub.bot.name} foi renovado até {until}. Obrigado!", "payment", f"/painel/bots/{sub.pk}")
    notify_admins(
        "Renovação paga",
        f"{order.user.name or order.user.email} renovou {order.bot_name} ({money_br(order.total)}, pedido {order.number}) até {until}."
        + ("" if sub.status == Subscription.Status.ACTIVE else f" Atenção: a contratação está {sub.get_status_display().lower()}."),
        "/admin/pedidos",
        email=True,
    )


def fulfill_order(order: Order) -> None:
    """Marca como pago e cria a assinatura. Chamar com o pedido travado, uma única vez."""
    now = timezone.now()
    # O uso do cupom foi reservado na criação; só é contado de novo se a reserva já tinha sido
    # devolvida (pedido cancelado/expirado que acabou sendo pago).
    reservation_released = order.status in (Order.Status.CANCELLED, Order.Status.EXPIRED)
    order.status = Order.Status.PAID
    order.paid_at = now
    order.save(update_fields=["status", "paid_at", "updated_at"])
    if order.coupon_id and reservation_released:
        Coupon.objects.filter(pk=order.coupon_id).update(used_count=F("used_count") + 1)
    if order.renews_id:
        _fulfill_renewal(order, now)
        return
    if order.billing_period == Plan.Period.COINS:
        # Moedas: o dono entrega pelo bot no número informado. Não cria assinatura.
        amount = f"{order.coins or 0:,}".replace(",", ".")
        notify(
            order.user,
            "Pagamento confirmado",
            f"Recebemos o pagamento das suas {amount} moedas (pedido {order.number}). O dono vai entregar no WhatsApp +{order.activation_whatsapp}.",
            "payment",
            f"/checkout/{order.uuid}",
        )
        notify_admins(
            "Entregar moedas",
            f"Pedido {order.number} pago: entregue {amount} moedas no WhatsApp +{order.activation_whatsapp} "
            f"({order.user.name or order.user.email}, {money_br(order.total)}).",
            "/admin/pedidos",
            email=True,
        )
        return
    if order.billing_period == Plan.Period.SUPPORT:
        # Apoio: só agradece. Não cria assinatura nem pede ativação.
        notify(order.user, "Obrigado pelo apoio!", f"Recebemos seu apoio de R$ {order.total:.2f}. Valeu! 💜", "payment")
        notify_admins("Novo apoio", f"{order.user.name or order.user.email} apoiou com {money_br(order.total)} (pedido {order.number}).", "/admin/pedidos", email=True)
        return
    expires_at = period_end(order, now)
    subscription, _ = Subscription.objects.get_or_create(
        order=order,
        defaults={
            "user": order.user,
            "bot": order.plan.bot,
            "starts_at": now,
            "expires_at": expires_at,
        },
    )
    notify(
        order.user,
        "Pagamento confirmado",
        f"Seu pedido {order.number} ({order.bot_name}) foi confirmado. A ativação está pendente.",
        "payment",
        f"/painel/bots/{subscription.pk}",
    )
    if order.activation_whatsapp:
        notify_admins(
            "Ativar VIP",
            f"Pedido {order.number} pago: ative {order.bot_name} no WhatsApp +{order.activation_whatsapp}.",
            "/admin/pedidos",
            email=True,
        )
    else:
        notify_admins(
            "Pagamento aprovado",
            f"{order.user.name or order.user.email} pagou {money_br(order.total)} no pedido {order.number} ({order.bot_name}). "
            "Aguarde o link do grupo no WhatsApp para ativar.",
            "/admin/pedidos",
            email=True,
        )


def revoke_order(order: Order) -> None:
    """Reembolso total ou chargeback: atualiza o pedido e suspende a assinatura."""
    if order.status == Order.Status.REFUNDED:
        return
    order.status = Order.Status.REFUNDED
    order.save(update_fields=["status", "updated_at"])
    # Renovação reembolsada suspende a contratação que ela estendeu.
    affected = Q(order=order) | Q(pk=order.renews_id) if order.renews_id else Q(order=order)
    Subscription.objects.filter(affected).exclude(status=Subscription.Status.CANCELLED).update(
        status=Subscription.Status.SUSPENDED
    )
    notify(order.user, "Pedido reembolsado", f"O pedido {order.number} foi reembolsado.", "payment")
    notify_admins("Pedido reembolsado", f"O pedido {order.number} ({order.bot_name}) foi reembolsado ou contestado.", "/admin/pedidos", email=True)


def expire_order_if_stale(order: Order) -> bool:
    if order.status in Order.PAYABLE and order.created_at < timezone.now() - timedelta(hours=Order.EXPIRY_HOURS):
        order.status = Order.Status.EXPIRED
        order.save(update_fields=["status", "updated_at"])
        release_coupon(order)
        return True
    return False


def release_coupon(order: Order) -> None:
    """Devolve o uso reservado do cupom de um pedido que não será pago."""
    if order.coupon_id:
        Coupon.objects.filter(pk=order.coupon_id, used_count__gt=0).update(used_count=F("used_count") - 1)
