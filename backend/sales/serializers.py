from rest_framework import serializers

from payments.serializers import PaymentSerializer

from .models import Order, Subscription


class OrderSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source="uuid", read_only=True)
    number = serializers.CharField(read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    subscription_id = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id", "number", "status", "status_label", "bot_name", "bot_slug", "plan_name",
            "billing_period", "unit_price", "discount", "total", "coupon_code", "created_at",
            "paid_at", "payments", "subscription_id", "activation_whatsapp", "days", "coins", "is_renewal",
        ]

    is_renewal = serializers.SerializerMethodField()

    def get_subscription_id(self, obj):
        if obj.renews_id:
            return obj.renews_id
        subscription = getattr(obj, "subscription", None)
        return subscription.pk if subscription else None

    def get_is_renewal(self, obj):
        return obj.renews_id is not None


class OrderCreateSerializer(serializers.Serializer):
    plan_id = serializers.IntegerField(min_value=1)
    coupon_code = serializers.CharField(max_length=40, required=False, allow_blank=True, allow_null=True)
    activation_whatsapp = serializers.CharField(max_length=30, required=False, allow_blank=True, allow_null=True)
    days = serializers.IntegerField(min_value=1, max_value=365, required=False, allow_null=True)
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, allow_null=True)
    packs = serializers.IntegerField(min_value=1, max_value=1000, required=False, allow_null=True)

    def validate_activation_whatsapp(self, value):
        digits = "".join(ch for ch in (value or "") if ch.isdigit())
        if not digits:
            return ""
        if len(digits) in (10, 11):  # número brasileiro sem o DDI
            digits = "55" + digits
        if not 12 <= len(digits) <= 15:
            raise serializers.ValidationError("Informe o número com DDD, por exemplo (63) 99999-9999.")
        return digits


class CouponCheckSerializer(serializers.Serializer):
    # Sem limite curto no código: cupom inválido deve responder 200 com valid=false.
    plan_id = serializers.IntegerField(min_value=1)
    coupon_code = serializers.CharField(max_length=200, required=False, allow_blank=True, allow_null=True)
    days = serializers.IntegerField(min_value=1, max_value=365, required=False, allow_null=True)
    packs = serializers.IntegerField(min_value=1, max_value=1000, required=False, allow_null=True)


class PaySerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=["pix", "checkout"])


class SubscriptionSerializer(serializers.ModelSerializer):
    bot = serializers.SerializerMethodField()
    plan_name = serializers.CharField(source="order.plan_name", read_only=True)
    billing_period = serializers.CharField(source="order.billing_period", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    order_number = serializers.CharField(source="order.number", read_only=True)

    class Meta:
        model = Subscription
        fields = [
            "id", "bot", "plan_name", "billing_period", "status", "status_label", "starts_at",
            "expires_at", "order_number", "activation_notes", "created_at", "can_renew",
        ]

    can_renew = serializers.SerializerMethodField()

    def get_can_renew(self, obj):
        from .services import renewal_blocker

        return not renewal_blocker(obj)

    def get_bot(self, obj):
        bot = obj.bot
        return {
            "name": bot.name,
            "slug": bot.slug,
            "image": bot.image.url if bot.image else None,
            "integration_type": bot.integration_type,
            "documentation_url": bot.documentation_url,
            "requirements": bot.requirements,
            "activation_instructions": bot.activation_instructions,
        }
