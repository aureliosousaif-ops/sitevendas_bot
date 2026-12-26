"""Dashboard e exportações CSV, sempre a partir de dados reais."""
import csv
from datetime import datetime, time, timedelta

from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from django.http import StreamingHttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework.exceptions import ValidationError

from accounts.models import User
from core.api import money
from payments.models import Payment
from sales.models import Order, Subscription

from .serializers import AdminOrderSerializer

FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def day_start(day):
    return timezone.make_aware(datetime.combine(day, time.min))


def dashboard(days: int) -> dict:
    today = timezone.localdate()
    first = today - timedelta(days=days - 1)
    since = day_start(first)
    revenue = Payment.objects.revenue()
    period = revenue.filter(approved_at__gte=since)
    sold = Order.objects.filter(status__in=Order.SOLD)
    customers = User.objects.filter(is_staff=False)

    revenue_by_day = {
        row["day"]: row["total"]
        for row in period.annotate(day=TruncDate("approved_at")).values("day").order_by("day").annotate(total=Sum("net"))
    }
    orders_by_day = {
        row["day"]: row["total"]
        for row in sold.filter(paid_at__gte=since)
        .annotate(day=TruncDate("paid_at"))
        .values("day")
        .order_by("day")
        .annotate(total=Count("id"))
    }
    series = [
        {"date": day.isoformat(), "revenue": money(revenue_by_day.get(day)), "orders": orders_by_day.get(day, 0)}
        for day in (first + timedelta(days=i) for i in range(days))
    ]

    revenue_by_bot = {
        row["order__bot_slug"]: row["total"]
        for row in period.values("order__bot_slug").order_by("order__bot_slug").annotate(total=Sum("net"))
    }
    top = (
        sold.filter(paid_at__gte=since)
        .values("bot_slug", "bot_name")
        .order_by()
        .annotate(sales=Count("id"))
        .order_by("-sales", "bot_name")[:5]
    )
    return {
        "revenue_total": money(revenue.aggregate(total=Sum("net"))["total"]),
        "revenue_period": money(period.aggregate(total=Sum("net"))["total"]),
        "sales_count": sold.count(),
        "sales_period": sold.filter(paid_at__gte=since).count(),
        "customers_count": customers.count(),
        "new_customers_period": customers.filter(date_joined__gte=since).count(),
        "orders_pending": Order.objects.filter(status__in=Order.PAYABLE).count(),
        "subscriptions_active": Subscription.objects.filter(status=Subscription.Status.ACTIVE).count(),
        "revenue_series": series,
        "top_bots": [
            {
                "name": row["bot_name"],
                "slug": row["bot_slug"],
                "sales": row["sales"],
                "revenue": money(revenue_by_bot.get(row["bot_slug"])),
            }
            for row in top
        ],
        "recent_orders": AdminOrderSerializer(Order.objects.with_related()[:10], many=True).data,
    }


def safe_cell(value) -> str:
    """Neutraliza CSV/formula injection."""
    text = "" if value is None else str(value)
    return "'" + text if text.startswith(FORMULA_PREFIXES) else text


class _Echo:
    def write(self, value):
        return value


def csv_response(filename: str, header: list[str], rows) -> StreamingHttpResponse:
    writer = csv.writer(_Echo())

    def stream():
        yield "\ufeff" + writer.writerow(header)
        for row in rows:
            yield writer.writerow([safe_cell(cell) for cell in row])

    response = StreamingHttpResponse(stream(), content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response


def date_range(queryset, field: str, params):
    for name, lookup, offset in (("start", "gte", 0), ("end", "lt", 1)):
        raw = params.get(name)
        if not raw:
            continue
        try:
            day = parse_date(raw)
        except ValueError:
            day = None
        if day is None:
            raise ValidationError({name: ["Use o formato AAAA-MM-DD."]})
        queryset = queryset.filter(**{f"{field}__{lookup}": day_start(day + timedelta(days=offset))})
    return queryset


def _local(value):
    return timezone.localtime(value).strftime("%Y-%m-%d %H:%M") if value else ""


def sales_csv(params):
    orders = date_range(Order.objects.filter(paid_at__isnull=False), "paid_at", params)
    rows = (
        [
            o.number, _local(o.paid_at), o.user.name, o.user.email, o.bot_name, o.plan_name,
            o.unit_price, o.discount, o.total, o.coupon_code, o.get_status_display(),
        ]
        for o in orders.select_related("user").order_by("paid_at").iterator()
    )
    header = [
        "pedido", "pago_em", "cliente", "email", "bot", "plano",
        "preco", "desconto", "total", "cupom", "status",
    ]
    return csv_response("vendas.csv", header, rows)


def payments_csv(params):
    payments = date_range(Payment.objects.all(), "created_at", params)
    rows = (
        [
            p.id, p.provider_payment_id, p.order.number, p.order.user.email, p.get_method_display(),
            p.get_status_display(), p.amount, p.refunded_amount, "sim" if p.is_duplicate else "não",
            _local(p.created_at), _local(p.approved_at),
        ]
        for p in payments.select_related("order__user").order_by("created_at").iterator()
    )
    header = [
        "id", "id_mercadopago", "pedido", "email", "metodo", "status",
        "valor", "reembolsado", "duplicado", "criado_em", "aprovado_em",
    ]
    return csv_response("pagamentos.csv", header, rows)
