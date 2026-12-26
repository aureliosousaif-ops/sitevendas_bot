from rest_framework import serializers

from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id", "method", "status", "status_label", "amount", "created_at", "approved_at",
            "pix_qr_code", "pix_qr_code_base64", "pix_ticket_url", "pix_expires_at", "checkout_url",
        ]


class AccountPaymentSerializer(PaymentSerializer):
    order_number = serializers.CharField(source="order.number", read_only=True)
    bot_name = serializers.CharField(source="order.bot_name", read_only=True)

    class Meta(PaymentSerializer.Meta):
        fields = PaymentSerializer.Meta.fields + ["order_number", "bot_name"]
