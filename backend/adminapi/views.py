from django.db import transaction
from django.db.models import Count, DecimalField, F, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from rest_framework import mixins, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User, notify
from catalog.models import Bot, BotFAQ, BotImage, Category, Plan
from core.permissions import IsPanelAdmin
from core.audit import audit
from core.models import AuditLog, SiteFAQ, StoreSettings, Testimonial
from payments import services as payment_services
from payments.mercadopago import Client, MercadoPagoError, NotConfigured
from payments.models import Payment, Refund, WebhookEvent
from sales.models import Coupon, Order, Subscription
from sales.serializers import OrderSerializer
from support.models import Ticket
from support.serializers import ReplySerializer
from support.views import tickets_queryset

from . import reports
from . import serializers as s


class AdminView(APIView):
    permission_classes = [IsPanelAdmin]


class AuditedMixin:
    """AuditLog para criação, edição e exclusão (somente nomes de campos, sem valores)."""

    permission_classes = [IsPanelAdmin]

    @transaction.atomic
    def perform_create(self, serializer):
        instance = serializer.save()
        audit(self.request, "create", instance, {"fields": sorted(serializer.validated_data)})

    @transaction.atomic
    def perform_update(self, serializer):
        fields = sorted(serializer.validated_data)
        instance = serializer.save()
        audit(self.request, "update", instance, {"fields": fields})

    @transaction.atomic
    def perform_destroy(self, instance):
        audit(self.request, "delete", instance, {"label": str(instance)[:120]})
        instance.delete()


def int_param(request, name):
    value = request.query_params.get(name, "")
    return int(value) if value.isdigit() else None


class CrudViewSet(AuditedMixin, viewsets.ModelViewSet):
    pass


class BotScopedViewSet(CrudViewSet):
    def get_queryset(self):
        queryset = super().get_queryset()
        bot = int_param(self.request, "bot")
        return queryset.filter(bot_id=bot) if bot is not None else queryset


class CategoryViewSet(CrudViewSet):
    queryset = Category.objects.all()
    serializer_class = s.CategoryAdminSerializer


class BotViewSet(CrudViewSet):
    serializer_class = s.BotAdminSerializer

    def get_queryset(self):
        queryset = Bot.objects.all()
        params = self.request.query_params
        if search := params.get("search"):
            queryset = queryset.filter(Q(name__icontains=search) | Q(slug__icontains=search))
        if params.get("is_active") in ("true", "false"):
            queryset = queryset.filter(is_active=params["is_active"] == "true")
        return queryset


class PlanViewSet(BotScopedViewSet):
    queryset = Plan.objects.order_by("bot_id", "order", "price", "id")
    serializer_class = s.PlanAdminSerializer


class BotFAQViewSet(BotScopedViewSet):
    queryset = BotFAQ.objects.order_by("bot_id", "order", "id")
    serializer_class = s.BotFAQAdminSerializer


class BotImageViewSet(BotScopedViewSet):
    queryset = BotImage.objects.order_by("bot_id", "order", "id")
    serializer_class = s.BotImageAdminSerializer


class CouponViewSet(CrudViewSet):
    queryset = Coupon.objects.all()
    serializer_class = s.CouponAdminSerializer


class TestimonialViewSet(CrudViewSet):
    queryset = Testimonial.objects.all()
    serializer_class = s.TestimonialAdminSerializer


class FAQViewSet(CrudViewSet):
    queryset = SiteFAQ.objects.all()
    serializer_class = s.SiteFAQAdminSerializer


def customers_queryset():
    orders = (
        Order.objects.filter(user=OuterRef("pk")).values("user").order_by().annotate(n=Count("id")).values("n")
    )
    spent = (
        Payment.objects.revenue()
        .filter(order__user=OuterRef("pk"))
        .values("order__user")
        .order_by()
        .annotate(total=Sum(F("amount") - F("refunded_amount")))
        .values("total")
    )
    decimal = DecimalField(max_digits=12, decimal_places=2)
    return User.objects.filter(is_staff=False).annotate(
        orders_count=Coalesce(Subquery(orders), 0),
        total_spent=Coalesce(Subquery(spent, output_field=decimal), Value(0), output_field=decimal),
    ).order_by("-date_joined", "-id")


class CustomerViewSet(
    AuditedMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = s.CustomerSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        queryset = customers_queryset()
        if search := self.request.query_params.get("search"):
            queryset = queryset.filter(Q(name__icontains=search) | Q(email__icontains=search))
        return queryset

    def retrieve(self, request, *args, **kwargs):
        user = self.get_object()
        data = self.get_serializer(user).data
        data["orders"] = OrderSerializer(Order.objects.filter(user=user).with_related(), many=True).data
        data["subscriptions"] = s.AdminSubscriptionSerializer(
            Subscription.objects.filter(user=user).select_related("order", "bot", "user"), many=True
        ).data
        return Response(data)


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsPanelAdmin]
    serializer_class = s.AdminOrderSerializer
    lookup_field = "uuid"
    lookup_value_regex = "[0-9a-fA-F-]{36}"

    def get_queryset(self):
        queryset = Order.objects.with_related()
        params = self.request.query_params
        if status := params.get("status"):
            queryset = queryset.filter(status=status)
        if search := params.get("search", "").strip():
            query = (
                Q(user__email__icontains=search) | Q(user__name__icontains=search) | Q(bot_name__icontains=search)
            )
            number = search.upper().removeprefix("NB-")
            if number.isdigit() and len(number) <= 12:
                query |= Q(pk=int(number))
            queryset = queryset.filter(query)
        return queryset


class PaymentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsPanelAdmin]
    serializer_class = s.AdminPaymentSerializer

    def get_queryset(self):
        queryset = Payment.objects.select_related("order__user")
        for name in ("status", "method"):
            if value := self.request.query_params.get(name):
                queryset = queryset.filter(**{name: value})
        return queryset


class RefundPaymentView(AdminView):
    def post(self, request, pk):
        payment = get_object_or_404(Payment, pk=pk)
        serializer = s.RefundRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        refund = payment_services.refund_payment(
            payment.pk, serializer.validated_data.get("amount"), request.user
        )
        audit(request, "refund", payment, {"amount": str(refund.amount), "refund_id": refund.pk})
        return Response(s.RefundSerializer(refund).data, status=201)


class RefundViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsPanelAdmin]
    serializer_class = s.RefundSerializer
    queryset = Refund.objects.select_related("payment__order", "created_by")


class WebhookEventViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsPanelAdmin]
    serializer_class = s.WebhookEventSerializer
    queryset = WebhookEvent.objects.all()


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsPanelAdmin]
    serializer_class = s.AuditLogSerializer
    queryset = AuditLog.objects.select_related("actor")


class SubscriptionViewSet(AuditedMixin, mixins.UpdateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = s.AdminSubscriptionSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_queryset(self):
        queryset = Subscription.objects.select_related("order", "bot", "user")
        if status := self.request.query_params.get("status"):
            queryset = queryset.filter(status=status)
        return queryset

    def partial_update(self, request, *args, **kwargs):
        subscription = self.get_object()
        previous = subscription.status
        serializer = s.SubscriptionUpdateSerializer(subscription, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            self.perform_update(serializer)
            if subscription.status != previous:
                notify(
                    subscription.user,
                    "Assinatura atualizada",
                    f"{subscription.bot.name}: {subscription.get_status_display()}.",
                    "subscription",
                    f"/painel/bots/{subscription.pk}",
                )
        return Response(s.AdminSubscriptionSerializer(subscription).data)


class TicketViewSet(AuditedMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = s.AdminTicketSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        queryset = tickets_queryset()
        if status := self.request.query_params.get("status"):
            queryset = queryset.filter(status=status)
        return queryset

    def partial_update(self, request, *args, **kwargs):
        ticket = self.get_object()
        value = request.data.get("status")
        if value not in Ticket.Status.values:
            return Response({"status": ["Status inválido."]}, status=400)
        with transaction.atomic():
            changed = ticket.status != value
            ticket.status = value
            ticket.save(update_fields=["status", "updated_at"])
            audit(request, "update", ticket, {"fields": ["status"]})
            if changed:
                notify(
                    ticket.user,
                    "Chamado atualizado",
                    f"Seu chamado “{ticket.subject}” agora está: {ticket.get_status_display().lower()}.",
                    "support",
                    f"/painel/suporte/{ticket.pk}",
                )
        return Response(self.get_serializer(self.get_queryset().get(pk=ticket.pk)).data)

    def reply(self, request, pk=None):
        ticket = self.get_object()
        serializer = ReplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            ticket.add_message(request.user, serializer.validated_data["message"], is_staff=True)
            notify(
                ticket.user,
                "Resposta do suporte",
                f"Seu chamado “{ticket.subject}” recebeu uma resposta.",
                "support",
                f"/painel/suporte/{ticket.pk}",
            )
            audit(request, "reply", ticket)
        return Response(self.get_serializer(tickets_queryset().get(pk=ticket.pk)).data)


class SettingsView(AdminView):
    def get(self, request):
        return Response(s.AdminSettingsSerializer(StoreSettings.load()).data)

    def patch(self, request):
        serializer = s.AdminSettingsSerializer(StoreSettings.load(), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        fields = sorted(k for k, v in serializer.validated_data.items() if v is not False or not k.startswith("clear_"))
        with transaction.atomic():
            instance = serializer.save()
            audit(request, "update", instance, {"fields": fields})
        return Response(s.AdminSettingsSerializer(instance).data)


class TestMercadoPagoView(AdminView):
    def post(self, request):
        try:
            data = Client.from_settings().me()
        except NotConfigured:
            result = {"ok": False, "detail": "Access token do Mercado Pago não configurado."}
        except MercadoPagoError as exc:
            detail = "Credencial recusada pelo Mercado Pago." if exc.is_definitive else str(exc.detail)
            result = {"ok": False, "detail": detail}
        else:
            account = data.get("nickname") or data.get("id")
            mode = "teste" if "test_user" in (data.get("tags") or []) else "produção"
            result = {"ok": True, "mode": mode, "detail": f"Credencial válida — conta {account}, modo {mode}."}
        audit(request, "test_mercadopago", StoreSettings.load(), {"ok": result["ok"]})
        return Response(result)


class TeamView(AdminView):
    """Quem pode entrar no painel (somente leitura; o acesso é dado pelo comando create_admin)."""

    def get(self, request):
        users = User.objects.filter(is_staff=True, is_active=True, role__in=User.PANEL_ROLES).order_by("role", "name")
        return Response([
            {"id": u.pk, "name": u.name, "email": u.email, "role": u.role, "role_label": u.get_role_display(),
             "last_login": u.last_login}
            for u in users
        ])


class DashboardView(AdminView):
    def get(self, request):
        days = int_param(request, "days") or 30
        return Response(reports.dashboard(min(max(days, 1), 366)))


class SalesReportView(AdminView):
    def get(self, request):
        return reports.sales_csv(request.query_params)


class PaymentsReportView(AdminView):
    def get(self, request):
        return reports.payments_csv(request.query_params)
