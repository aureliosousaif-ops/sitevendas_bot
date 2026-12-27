"""Área do cliente: /api/account/."""
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core.api import Conflict, money
from payments.models import Payment
from payments.serializers import AccountPaymentSerializer
from sales import services as sales_services
from sales.models import Order, Subscription
from sales.serializers import OrderSerializer, SubscriptionSerializer

from .models import Notification
from .serializers import NotificationSerializer


class OverviewView(APIView):
    def get(self, request):
        orders = Order.objects.filter(user=request.user)
        spent = Payment.objects.revenue().filter(order__user=request.user).aggregate(total=Sum("net"))
        return Response(
            {
                "active_subscriptions": Subscription.objects.filter(
                    user=request.user, status=Subscription.Status.ACTIVE
                ).count(),
                "pending_orders": orders.filter(status__in=Order.PAYABLE).count(),
                "total_spent": money(spent["total"]),
                "unread_notifications": Notification.objects.filter(user=request.user, is_read=False).count(),
                "recent_orders": OrderSerializer(orders.with_related()[:5], many=True).data,
            }
        )


class SubscriptionQuerysetMixin:
    serializer_class = SubscriptionSerializer

    def get_queryset(self):
        return Subscription.objects.filter(user=self.request.user).select_related("order", "bot")


class SubscriptionListView(SubscriptionQuerysetMixin, ListAPIView):
    pagination_class = None


class SubscriptionDetailView(SubscriptionQuerysetMixin, RetrieveAPIView):
    pass


class SubscriptionRenewView(APIView):
    """Cria (ou devolve, se já houver um em aberto) o pedido de renovação da contratação."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "pay"

    def post(self, request, pk):
        sub = get_object_or_404(Subscription.objects.select_related("order", "bot"), pk=pk, user=request.user)
        try:
            order, created = sales_services.renew_subscription(request.user, sub)
        except sales_services.RenewError as exc:
            raise Conflict(str(exc)) from exc
        return Response(OrderSerializer(Order.objects.with_related().get(pk=order.pk)).data, status=201 if created else 200)


class PaymentListView(ListAPIView):
    serializer_class = AccountPaymentSerializer

    def get_queryset(self):
        return Payment.objects.filter(order__user=self.request.user).select_related("order")


class NotificationListView(ListAPIView):
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)


class NotificationSummaryView(APIView):
    """Para o sino: total não lido e as 6 mais recentes, numa consulta leve que a tela repete a cada 30 s."""

    def get(self, request):
        qs = Notification.objects.filter(user=request.user)
        return Response({
            "unread": qs.filter(is_read=False).count(),
            "latest": NotificationSerializer(qs[:6], many=True).data,
        })


class NotificationReadView(APIView):
    def post(self, request, pk):
        notification = get_object_or_404(Notification, pk=pk, user=request.user)
        notification.is_read = True
        notification.save(update_fields=["is_read"])
        return Response(status=204)


class NotificationReadAllView(APIView):
    def post(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response(status=204)
