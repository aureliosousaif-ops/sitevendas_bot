import uuid as uuid_lib
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from catalog.models import Bot, Plan

ZERO = Decimal("0.00")


class Coupon(models.Model):
    class DiscountType(models.TextChoices):
        PERCENT = "percent", "Percentual"
        FIXED = "fixed", "Valor fixo"

    code = models.CharField(max_length=40, unique=True)
    discount_type = models.CharField(max_length=10, choices=DiscountType.choices)
    value = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    max_uses = models.PositiveIntegerField(null=True, blank=True)
    used_count = models.PositiveIntegerField(default=0)
    valid_from = models.DateTimeField(null=True, blank=True)
    valid_until = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    min_order_value = models.DecimalField(
        max_digits=10, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)]
    )

    class Meta:
        ordering = ["-id"]
        verbose_name = "cupom"
        verbose_name_plural = "cupons"

    def save(self, *args, **kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.code


class OrderQuerySet(models.QuerySet):
    def with_related(self):
        return self.select_related("user", "subscription").prefetch_related("payments")


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pendente"
        AWAITING = "awaiting_payment", "Aguardando pagamento"
        PAID = "paid", "Pago"
        CANCELLED = "cancelled", "Cancelado"
        EXPIRED = "expired", "Expirado"
        REFUNDED = "refunded", "Reembolsado"
        PARTIALLY_REFUNDED = "partially_refunded", "Parcialmente reembolsado"

    PAYABLE = (Status.PENDING, Status.AWAITING)
    SOLD = (Status.PAID, Status.PARTIALLY_REFUNDED)
    EXPIRY_HOURS = 24

    uuid = models.UUIDField(default=uuid_lib.uuid4, unique=True, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="orders")
    coupon = models.ForeignKey(Coupon, null=True, blank=True, on_delete=models.PROTECT, related_name="orders")
    # Snapshot no momento da compra.
    bot_name = models.CharField(max_length=120)
    bot_slug = models.SlugField(max_length=140)
    plan_name = models.CharField(max_length=80)
    billing_period = models.CharField(max_length=20, choices=Plan.Period.choices)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=ZERO)
    total = models.DecimalField(max_digits=10, decimal_places=2)
    coupon_code = models.CharField(max_length=40, blank=True)
    # Número em que o bot deve ser ativado (só para bots que pedem, como o VIP). Só dígitos, com DDI.
    activation_whatsapp = models.CharField("WhatsApp para ativação", max_length=16, blank=True)
    # Plano por dia: quantos dias foram comprados (o valor é dias × preço do dia).
    days = models.PositiveIntegerField(null=True, blank=True)
    # Plano de moedas: quantas moedas o dono deve entregar (pacotes × COINS_PER_PACK).
    coins = models.PositiveBigIntegerField("moedas", null=True, blank=True)
    # Renovação: o pagamento estende esta contratação em vez de criar outra.
    renews = models.ForeignKey(
        "Subscription", null=True, blank=True, on_delete=models.PROTECT, related_name="renewals", verbose_name="renova"
    )

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True, db_index=True)
    preference_id = models.CharField(max_length=100, blank=True)
    checkout_url = models.URLField(max_length=600, blank=True)
    last_synced_at = models.DateTimeField(null=True, blank=True)

    objects = OrderQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name = "pedido"

    @property
    def number(self) -> str:
        return f"NB-{self.pk:06d}"

    def __str__(self):
        return self.number


class Subscription(models.Model):
    class Status(models.TextChoices):
        PENDING_ACTIVATION = "pending_activation", "Aguardando ativação"
        ACTIVE = "active", "Ativa"
        SUSPENDED = "suspended", "Suspensa"
        CANCELLED = "cancelled", "Cancelada"
        EXPIRED = "expired", "Expirada"

    order = models.OneToOneField(Order, on_delete=models.PROTECT, related_name="subscription")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="subscriptions")
    bot = models.ForeignKey(Bot, on_delete=models.PROTECT, related_name="subscriptions")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_ACTIVATION)
    starts_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    activation_notes = models.TextField(blank=True)
    expiry_reminded_at = models.DateTimeField(null=True, blank=True)  # aviso de "vence em breve" já enviado
    # Anotações não secretas sobre a ativação. Nunca armazene tokens aqui.
    config = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name = "assinatura"

    RENEWABLE_PERIODS = ("monthly", "quarterly", "yearly", "daily")
    RENEWABLE_STATUSES = (Status.ACTIVE, Status.EXPIRED)

    def __str__(self):
        return f"{self.order.number} - {self.bot.name}"
