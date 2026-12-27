from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models

from core.uploads import RandomUpload, validate_image


class Category(models.Model):
    name = models.CharField(max_length=80)
    slug = models.SlugField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "name"]
        verbose_name = "categoria"

    def __str__(self):
        return self.name


class Bot(models.Model):
    class Integration(models.TextChoices):
        CLOUD_API = "whatsapp_cloud_api", "WhatsApp Cloud API"
        MANUAL = "manual", "Ativação manual"
        CUSTOM = "custom", "Integração personalizada"

    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL, related_name="bots")
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    tagline = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to=RandomUpload("bots"), validators=[validate_image], blank=True, null=True)
    features = models.JSONField(default=list, blank=True)
    compatibility = models.JSONField(default=list, blank=True)
    requirements = models.TextField(blank=True)
    activation_instructions = models.TextField(blank=True)
    documentation_url = models.URLField(blank=True)
    demo_url = models.URLField(blank=True)
    integration_type = models.CharField(max_length=30, choices=Integration.choices, default=Integration.MANUAL)
    asks_activation_whatsapp = models.BooleanField(
        "pede WhatsApp para ativar", default=False,
        help_text="No checkout, o cliente informa o número de WhatsApp em que o bot será ativado (ex.: VIP).",
    )
    is_active = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["order", "name"]

    def __str__(self):
        return self.name


class Plan(models.Model):
    class Period(models.TextChoices):
        ONE_TIME = "one_time", "Pagamento único"
        MONTHLY = "monthly", "Mensal"
        QUARTERLY = "quarterly", "Trimestral"
        YEARLY = "yearly", "Anual"
        DAILY = "daily", "Por dia"  # price = valor de cada dia; o cliente escolhe quantos dias (mínimo min_days)
        SUPPORT = "support", "Apoio"  # price = valor mínimo; o cliente escolhe o valor; não gera assinatura
        COINS = "coins", "Moedas"  # price = valor de cada pacote de COINS_PER_PACK moedas; mínimo min_days pacotes; entrega manual

    bot = models.ForeignKey(Bot, on_delete=models.CASCADE, related_name="plans")
    name = models.CharField(max_length=80)
    billing_period = models.CharField(max_length=20, choices=Period.choices, default=Period.MONTHLY)
    price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("1.00"))])
    min_days = models.PositiveIntegerField(
        "mínimo de dias", default=15, validators=[MinValueValidator(1)],
        help_text="Plano por dia: mínimo de dias. Moedas: mínimo de pacotes.",
    )
    description = models.TextField(blank=True)
    features = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)
    is_highlighted = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "price", "id"]
        verbose_name = "plano"

    def __str__(self):
        return f"{self.bot.name} - {self.name}"

    MAX_DAYS = 365
    MAX_SUPPORT = Decimal("10000.00")
    COINS_PER_PACK = 10_000
    MAX_PACKS = 1000

    @property
    def unit_quantity(self) -> bool:
        """Planos em que o cliente escolhe a quantidade (dias ou pacotes) e o valor é quantidade × preço."""
        return self.billing_period in (self.Period.DAILY, self.Period.COINS)

    @property
    def starting_total(self) -> Decimal:
        """Menor valor que se paga neste plano (plano por dia: o mínimo de dias)."""
        return self.price * self.min_days if self.unit_quantity else self.price


class BotFAQ(models.Model):
    bot = models.ForeignKey(Bot, on_delete=models.CASCADE, related_name="faqs")
    question = models.CharField(max_length=300)
    answer = models.TextField()
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "FAQ do bot"
        verbose_name_plural = "FAQs dos bots"

    def __str__(self):
        return self.question


class BotImage(models.Model):
    bot = models.ForeignKey(Bot, on_delete=models.CASCADE, related_name="gallery")
    image = models.ImageField(upload_to=RandomUpload("gallery"), validators=[validate_image])
    caption = models.CharField(max_length=200, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "imagem do bot"
        verbose_name_plural = "imagens dos bots"

    def __str__(self):
        return f"{self.bot.name} #{self.pk}"
