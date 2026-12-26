from decimal import Decimal

from django.db import models
from django.utils.text import slugify
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from accounts.models import User
from accounts.serializers import check_password_strength
from catalog.models import Bot, BotFAQ, BotImage, Category, Plan
from core.api import FormSafeBooleanField, StringListField
from core.models import AuditLog, SiteFAQ, StoreSettings, Testimonial
from core.serializers import BUSINESS_FIELDS
from payments.models import Payment, Refund, WebhookEvent
from payments.serializers import PaymentSerializer
from sales.models import Coupon, Subscription
from sales.serializers import OrderSerializer, SubscriptionSerializer
from support.serializers import TicketSerializer


class AdminModelSerializer(serializers.ModelSerializer):
    serializer_field_mapping = {
        **serializers.ModelSerializer.serializer_field_mapping,
        models.BooleanField: FormSafeBooleanField,
    }


def unique_slug(model, name: str) -> str:
    base = slugify(name)[:90] or "item"
    slug, index = base, 2
    while model.objects.filter(slug=slug).exists():
        slug, index = f"{base}-{index}", index + 1
    return slug


class SluggedSerializer(AdminModelSerializer):
    def create(self, validated_data):
        if not validated_data.get("slug"):
            validated_data["slug"] = unique_slug(self.Meta.model, validated_data["name"])
        return super().create(validated_data)


class CategoryAdminSerializer(SluggedSerializer):
    slug = serializers.SlugField(
        max_length=100, required=False, validators=[UniqueValidator(Category.objects.all())]
    )

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "description", "order", "is_active"]


class BotAdminSerializer(SluggedSerializer):
    slug = serializers.SlugField(max_length=140, required=False, validators=[UniqueValidator(Bot.objects.all())])
    features = StringListField(required=False)
    compatibility = StringListField(required=False)

    class Meta:
        model = Bot
        fields = [
            "id", "category", "name", "slug", "tagline", "description", "image", "features",
            "compatibility", "requirements", "activation_instructions", "documentation_url",
            "demo_url", "integration_type", "asks_activation_whatsapp", "is_active", "is_featured", "order", "created_at", "updated_at",
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["image"] = instance.image.url if instance.image else None
        return data


class PlanAdminSerializer(AdminModelSerializer):
    features = StringListField(required=False)

    class Meta:
        model = Plan
        fields = [
            "id", "bot", "name", "billing_period", "price", "min_days", "description", "features",
            "is_active", "is_highlighted", "order",
        ]


class BotFAQAdminSerializer(AdminModelSerializer):
    class Meta:
        model = BotFAQ
        fields = ["id", "bot", "question", "answer", "order"]


class BotImageAdminSerializer(AdminModelSerializer):
    class Meta:
        model = BotImage
        fields = ["id", "bot", "image", "caption", "order"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["image"] = instance.image.url if instance.image else None
        return data


class CouponAdminSerializer(AdminModelSerializer):
    code = serializers.CharField(max_length=40)

    class Meta:
        model = Coupon
        fields = [
            "id", "code", "discount_type", "value", "max_uses", "used_count",
            "valid_from", "valid_until", "is_active", "min_order_value",
        ]
        read_only_fields = ["used_count"]

    def validate_code(self, value):
        value = value.strip().upper()
        others = Coupon.objects.filter(code=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("Já existe um cupom com este código.")
        return value

    def validate(self, attrs):
        def current(name):
            return attrs.get(name, getattr(self.instance, name, None))

        if current("discount_type") == Coupon.DiscountType.PERCENT and current("value") > Decimal(100):
            raise serializers.ValidationError({"value": ["Percentual máximo: 100."]})
        start, end = current("valid_from"), current("valid_until")
        if start and end and end <= start:
            raise serializers.ValidationError({"valid_until": ["Deve ser posterior a valid_from."]})
        return attrs


class TestimonialAdminSerializer(AdminModelSerializer):
    class Meta:
        model = Testimonial
        fields = ["id", "name", "role", "content", "rating", "avatar", "is_published", "order", "created_at"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["avatar"] = instance.avatar.url if instance.avatar else None
        return data


class SiteFAQAdminSerializer(AdminModelSerializer):
    class Meta:
        model = SiteFAQ
        fields = ["id", "question", "answer", "category", "order", "is_active"]


class CustomerSerializer(AdminModelSerializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, required=False, max_length=128, trim_whitespace=False)
    orders_count = serializers.IntegerField(read_only=True, default=0)
    total_spent = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True, default=Decimal(0))

    class Meta:
        model = User
        fields = [
            "id", "name", "email", "phone", "date_joined", "is_active",
            "orders_count", "total_spent", "password",
        ]
        read_only_fields = ["date_joined"]

    def validate_email(self, value):
        value = value.lower()
        others = User.objects.filter(email__iexact=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("Já existe uma conta com este e-mail.")
        return value

    def validate(self, attrs):
        if attrs.get("password"):
            check_password_strength(attrs["password"], self.instance or User(email=attrs.get("email", "")))
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            validated_data.pop("email"), validated_data.pop("password", None), **validated_data
        )

    def update(self, instance, validated_data):
        if password := validated_data.pop("password", None):
            instance.set_password(password)
        return super().update(instance, validated_data)


def customer_brief(user) -> dict:
    return {"id": user.id, "name": user.name, "email": user.email}


class AdminOrderSerializer(OrderSerializer):
    customer = serializers.SerializerMethodField()

    class Meta(OrderSerializer.Meta):
        fields = OrderSerializer.Meta.fields + ["customer"]

    def get_customer(self, obj):
        return customer_brief(obj.user)


class AdminPaymentSerializer(PaymentSerializer):
    order_id = serializers.UUIDField(source="order.uuid", read_only=True)
    order_number = serializers.CharField(source="order.number", read_only=True)
    bot_name = serializers.CharField(source="order.bot_name", read_only=True)
    customer = serializers.SerializerMethodField()

    class Meta(PaymentSerializer.Meta):
        fields = PaymentSerializer.Meta.fields + [
            "order_id", "order_number", "bot_name", "customer",
            "provider_payment_id", "refunded_amount", "is_duplicate",
        ]

    def get_customer(self, obj):
        return customer_brief(obj.order.user)


class RefundRequestSerializer(serializers.Serializer):
    amount = serializers.DecimalField(
        max_digits=10, decimal_places=2, required=False, allow_null=True, min_value=Decimal("0.01")
    )

    def to_internal_value(self, data):
        if data.get("amount") == "":  # contrato: vazio = reembolso total
            data = {}
        return super().to_internal_value(data)


class RefundSerializer(serializers.ModelSerializer):
    payment_id = serializers.IntegerField(read_only=True)
    order_number = serializers.CharField(source="payment.order.number", read_only=True)
    created_by = serializers.CharField(source="created_by.email", read_only=True, default=None)

    class Meta:
        model = Refund
        fields = [
            "id", "payment_id", "order_number", "amount", "status",
            "provider_refund_id", "created_by", "created_at",
        ]


class WebhookEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebhookEvent
        fields = ["id", "request_id", "topic", "action", "data_id", "status", "error", "created_at", "processed_at"]


class AdminSubscriptionSerializer(SubscriptionSerializer):
    customer = serializers.SerializerMethodField()

    class Meta(SubscriptionSerializer.Meta):
        fields = SubscriptionSerializer.Meta.fields + ["customer", "config"]

    def get_customer(self, obj):
        return customer_brief(obj.user)


class SubscriptionUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subscription
        fields = ["status", "starts_at", "expires_at", "activation_notes", "config"]

    def validate_config(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Deve ser um objeto JSON.")
        if any(word in key.lower() for key in value for word in ("token", "secret", "password", "senha")):
            raise serializers.ValidationError("Não armazene segredos neste campo.")
        return value


class AdminTicketSerializer(TicketSerializer):
    customer = serializers.SerializerMethodField()

    class Meta(TicketSerializer.Meta):
        fields = TicketSerializer.Meta.fields + ["customer"]

    def get_customer(self, obj):
        return customer_brief(obj.user)


class AuditLogSerializer(serializers.ModelSerializer):
    actor = serializers.CharField(source="actor.email", read_only=True, default=None)

    class Meta:
        model = AuditLog
        fields = ["id", "actor", "action", "target_type", "target_id", "metadata", "ip", "created_at"]


class AdminSettingsSerializer(AdminModelSerializer):
    mp_access_token = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=500)
    mp_webhook_secret = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=500)
    clear_mp_access_token = serializers.BooleanField(write_only=True, required=False, default=False)
    clear_mp_webhook_secret = serializers.BooleanField(write_only=True, required=False, default=False)
    mp_access_token_set = serializers.SerializerMethodField()
    mp_webhook_secret_set = serializers.SerializerMethodField()
    mp_access_token_hint = serializers.SerializerMethodField()
    mp_webhook_secret_hint = serializers.SerializerMethodField()
    mp_token_source = serializers.SerializerMethodField()

    class Meta:
        model = StoreSettings
        fields = BUSINESS_FIELDS + [
            "mp_public_key", "mp_access_token", "mp_webhook_secret", "clear_mp_access_token",
            "clear_mp_webhook_secret", "mp_access_token_set", "mp_webhook_secret_set",
            "mp_access_token_hint", "mp_webhook_secret_hint", "mp_token_source",
        ]

    def get_mp_access_token_set(self, obj):
        return bool(obj.mp_access_token)

    def get_mp_webhook_secret_set(self, obj):
        return bool(obj.mp_webhook_secret)

    @staticmethod
    def _hint(value: str) -> str:
        """Só o prefixo e os 4 últimos caracteres, para conferir qual credencial está salva."""
        if not value:
            return ""
        prefix = value.split("-", 1)[0] + "-" if "-" in value[:10] else ""
        return f"{prefix}••••{value[-4:]}" if len(value) > 12 else "••••"

    def get_mp_access_token_hint(self, obj):
        return self._hint(obj.mp_access_token)

    def get_mp_webhook_secret_hint(self, obj):
        return self._hint(obj.mp_webhook_secret)

    def get_mp_token_source(self, obj):
        if obj.mp_access_token_encrypted:
            return "painel"
        return "servidor" if obj.mp_access_token else ""

    def update(self, instance, validated_data):
        for name in ("mp_access_token", "mp_webhook_secret"):
            value = validated_data.pop(name, "")
            clear = validated_data.pop(f"clear_{name}", False)
            setter = getattr(instance, f"set_{name}")
            if value:
                setter(value)
            elif clear:
                setter("")
        return super().update(instance, validated_data)
