from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import F

ZERO = Decimal("0.00")


class PaymentQuerySet(models.QuerySet):
    def revenue(self):
        """Pagamentos que contam como receita, anotados com o valor líquido (`net`)."""
        return self.filter(status=Payment.Status.APPROVED, is_duplicate=False).annotate(
            net=F("amount") - F("refunded_amount")
        )


class Payment(models.Model):
    class Method(models.TextChoices):
        PIX = "pix", "Pix"
        CHECKOUT = "checkout", "Checkout Mercado Pago"

    class Status(models.TextChoices):
        PENDING = "pending", "Pendente"
        IN_PROCESS = "in_process", "Em análise"
        APPROVED = "approved", "Aprovado"
        REJECTED = "rejected", "Recusado"
        CANCELLED = "cancelled", "Cancelado"
        REFUNDED = "refunded", "Reembolsado"
        CHARGED_BACK = "charged_back", "Contestado (chargeback)"

    OPEN = (Status.PENDING, Status.IN_PROCESS)

    order = models.ForeignKey("sales.Order", on_delete=models.PROTECT, related_name="payments")
    method = models.CharField(max_length=10, choices=Method.choices)
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.PENDING, db_index=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    refunded_amount = models.DecimalField(max_digits=10, decimal_places=2, default=ZERO)
    provider_payment_id = models.CharField(max_length=64, null=True, blank=True, unique=True)
    idempotency_key = models.CharField(max_length=100, null=True, blank=True, unique=True)
    pix_qr_code = models.TextField(blank=True)
    pix_qr_code_base64 = models.TextField(blank=True)
    pix_ticket_url = models.URLField(max_length=600, blank=True)
    pix_expires_at = models.DateTimeField(null=True, blank=True)
    checkout_url = models.URLField(max_length=600, blank=True)
    is_duplicate = models.BooleanField(default=False)
    approved_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = PaymentQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name = "pagamento"

    def __str__(self):
        return f"Pagamento {self.pk} ({self.status})"


class Refund(models.Model):
    payment = models.ForeignKey(Payment, on_delete=models.PROTECT, related_name="refunds")
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=20, default="approved")
    provider_refund_id = models.CharField(max_length=64, null=True, blank=True, unique=True)
    idempotency_key = models.CharField(max_length=100, unique=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name = "reembolso"

    def __str__(self):
        return f"Reembolso {self.pk}: {self.amount}"


class WebhookEvent(models.Model):
    class Status(models.TextChoices):
        RECEIVED = "received", "Recebido"
        PROCESSED = "processed", "Processado"
        IGNORED = "ignored", "Ignorado"
        ERROR = "error", "Erro"
        RETRY = "retry", "Falha temporária"

    request_id = models.CharField(max_length=120, unique=True)
    topic = models.CharField(max_length=60, blank=True)
    action = models.CharField(max_length=60, blank=True)
    data_id = models.CharField(max_length=64, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.RECEIVED)
    error = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name = "evento de webhook"
        verbose_name_plural = "eventos de webhook"

    def __str__(self):
        return f"{self.topic} {self.data_id}"
