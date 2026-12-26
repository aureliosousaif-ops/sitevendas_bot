from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from .crypto import decrypt, encrypt
from .uploads import RandomUpload, validate_image


class StoreSettings(models.Model):
    """Registro único com dados comerciais e credenciais do Mercado Pago."""

    business_name = models.CharField(max_length=120, default="Nickzinha Bot")
    legal_name = models.CharField(max_length=200, blank=True)
    document = models.CharField(max_length=30, blank=True)
    support_whatsapp = models.CharField(max_length=30, blank=True)
    support_email = models.EmailField(blank=True)
    instagram_url = models.URLField(blank=True)
    address = models.CharField(max_length=300, blank=True)
    about = models.TextField(blank=True)
    mp_public_key = models.CharField(max_length=200, blank=True)
    mp_access_token_encrypted = models.TextField(blank=True, editable=False)
    mp_webhook_secret_encrypted = models.TextField(blank=True, editable=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = verbose_name_plural = "configurações da loja"

    def __str__(self):
        return self.business_name

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls) -> "StoreSettings":
        return cls.objects.get_or_create(pk=1)[0]

    def set_mp_access_token(self, value: str) -> None:
        self.mp_access_token_encrypted = encrypt(value)

    def set_mp_webhook_secret(self, value: str) -> None:
        self.mp_webhook_secret_encrypted = encrypt(value)

    @property
    def mp_access_token(self) -> str:
        return decrypt(self.mp_access_token_encrypted) or settings.MERCADOPAGO_ACCESS_TOKEN

    @property
    def mp_webhook_secret(self) -> str:
        return decrypt(self.mp_webhook_secret_encrypted) or settings.MERCADOPAGO_WEBHOOK_SECRET


class Testimonial(models.Model):
    name = models.CharField(max_length=120)
    role = models.CharField(max_length=120, blank=True)
    content = models.TextField(max_length=2000)
    rating = models.PositiveSmallIntegerField(
        default=5, validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    avatar = models.ImageField(
        upload_to=RandomUpload("testimonials"), validators=[validate_image], blank=True, null=True
    )
    is_published = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "-created_at"]

    def __str__(self):
        return self.name


class SiteFAQ(models.Model):
    question = models.CharField(max_length=300)
    answer = models.TextField()
    category = models.CharField(max_length=80, blank=True)
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "FAQ do site"
        verbose_name_plural = "FAQs do site"

    def __str__(self):
        return self.question


class AuditLog(models.Model):
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=60)
    target_type = models.CharField(max_length=60)
    target_id = models.CharField(max_length=64, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    ip = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.action} {self.target_type} {self.target_id}"
