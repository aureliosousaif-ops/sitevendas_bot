from rest_framework import serializers

from .models import Ticket, TicketMessage


class TicketMessageSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.name", read_only=True)

    class Meta:
        model = TicketMessage
        fields = ["id", "author_name", "is_staff", "message", "created_at"]


class TicketSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    order_number = serializers.CharField(source="order.number", read_only=True, default=None)
    messages = TicketMessageSerializer(many=True, read_only=True)

    class Meta:
        model = Ticket
        fields = ["id", "subject", "status", "status_label", "order_number", "created_at", "updated_at", "messages"]


class TicketCreateSerializer(serializers.Serializer):
    subject = serializers.CharField(max_length=200)
    message = serializers.CharField(max_length=5000)
    order_id = serializers.UUIDField(required=False, allow_null=True)


class ReplySerializer(serializers.Serializer):
    message = serializers.CharField(max_length=5000)
