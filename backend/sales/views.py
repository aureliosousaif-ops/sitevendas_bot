from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from catalog.models import Plan
from core.api import Conflict, money
from payments import services as payment_services
from payments.serializers import PaymentSerializer

from . import services
from .models import Order
from .serializers import CouponCheckSerializer, OrderCreateSerializer, OrderSerializer, PaySerializer


def own_order(request, uuid) -> Order:
    return get_object_or_404(Order.objects.with_related(), uuid=uuid, user=request.user)


class OrderListCreateView(ListAPIView):
    serializer_class = OrderSerializer

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).with_related()

    def post(self, request):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        plan = services.active_plan(serializer.validated_data["plan_id"])
        if plan is None:
            return Response({"plan_id": ["Plano indisponível."]}, status=400)
        whatsapp = serializer.validated_data.get("activation_whatsapp") or ""
        is_coins = plan.billing_period == Plan.Period.COINS
        asks_whatsapp = plan.bot.asks_activation_whatsapp or is_coins
        if asks_whatsapp and not whatsapp:
            what = "as moedas" if is_coins else "a ativação"
            return Response({"activation_whatsapp": [f"Informe o número de WhatsApp que vai receber {what}."]}, status=400)
        if not asks_whatsapp:
            whatsapp = ""
        try:
            order, _ = services.create_order(
                request.user, plan, serializer.validated_data.get("coupon_code") or "", activation_whatsapp=whatsapp,
                days=serializer.validated_data.get("days"), amount=serializer.validated_data.get("amount"),
                packs=serializer.validated_data.get("packs"),
            )
        except services.PriceError as exc:
            return Response({exc.field: [str(exc)]}, status=400)
        except services.CouponError as exc:
            return Response({"coupon_code": [str(exc)]}, status=400)
        return Response(OrderSerializer(Order.objects.with_related().get(pk=order.pk)).data, status=201)


class ValidateCouponView(APIView):
    def post(self, request):
        serializer = CouponCheckSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        plan = services.active_plan(serializer.validated_data["plan_id"])
        if plan is None:
            return Response({"plan_id": ["Plano indisponível."]}, status=400)
        code = serializer.validated_data.get("coupon_code") or ""
        if plan.billing_period == Plan.Period.SUPPORT:
            return Response({"valid": False, "discount": "0.00", "total": money(plan.price), "message": "Apoio não aceita cupom."})
        try:
            if plan.billing_period == Plan.Period.COINS:
                price, _ = services.coins_price(plan, serializer.validated_data.get("packs"))
            else:
                price, _ = services.plan_price(plan, serializer.validated_data.get("days"))
        except services.PriceError as exc:
            return Response({exc.field: [str(exc)]}, status=400)
        try:
            coupon, discount, total = services.apply_coupon(price, code)
        except services.CouponError as exc:
            return Response({"valid": False, "discount": "0.00", "total": money(price), "message": str(exc)})
        return Response(
            {
                "valid": coupon is not None,
                "discount": money(discount),
                "total": money(total),
                "message": "Cupom aplicado." if coupon else "Informe um cupom.",
            }
        )


class OrderDetailView(APIView):
    def get(self, request, uuid):
        order = own_order(request, uuid)
        if payment_services.sync_order_if_due(order):
            order = own_order(request, uuid)
        return Response(OrderSerializer(order).data)


class OrderPayView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "pay"

    def post(self, request, uuid):
        order = own_order(request, uuid)
        serializer = PaySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = payment_services.pay_order(order, serializer.validated_data["method"])
        return Response(PaymentSerializer(payment).data)


class OrderCancelView(APIView):
    def post(self, request, uuid):
        with transaction.atomic():
            order = get_object_or_404(Order.objects.select_for_update(), uuid=uuid, user=request.user)
            if order.status not in Order.PAYABLE:
                raise Conflict("Este pedido não pode mais ser cancelado.")
            order.status = Order.Status.CANCELLED
            order.save(update_fields=["status", "updated_at"])
            services.release_coupon(order)
        return Response(OrderSerializer(own_order(request, uuid)).data)
