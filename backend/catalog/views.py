import django_filters
from django.db.models import Case, Count, F, Min, Prefetch, Q, When
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny

from .models import Bot, Category, Plan
from .serializers import BotDetailSerializer, BotListSerializer, CategorySerializer, PlanDetailSerializer

ACTIVE_PLAN = Q(plans__is_active=True)


def categories_with_count():
    return Category.objects.annotate(bot_count=Count("bots", filter=Q(bots__is_active=True)))


def public_bots():
    return (
        Bot.objects.filter(is_active=True)
        .annotate(
            # "A partir de": plano por dia conta o mínimo de dias; apoio e moedas não são preço de contratação.
            starting_price=Min(
                Case(
                    When(plans__billing_period=Plan.Period.DAILY, then=F("plans__price") * F("plans__min_days")),
                    default=F("plans__price"),
                ),
                filter=ACTIVE_PLAN & ~Q(plans__billing_period__in=(Plan.Period.SUPPORT, Plan.Period.COINS)),
            ),
            plans_count=Count("plans", filter=ACTIVE_PLAN),
        )
        .prefetch_related(Prefetch("category", queryset=categories_with_count()))
        .order_by("order", "name", "id")
    )


class BotFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(method="filter_category")
    featured = django_filters.BooleanFilter(field_name="is_featured")
    min_price = django_filters.NumberFilter(field_name="starting_price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="starting_price", lookup_expr="lte")

    class Meta:
        model = Bot
        fields = []

    def filter_category(self, queryset, name, value):
        return queryset.filter(category__slug=value, category__is_active=True)


class BotOrdering(filters.BaseFilterBackend):
    OPTIONS = {
        "order": ["order", "name"],
        "name": ["name"],
        "-created_at": ["-created_at"],
        "price": [F("starting_price").asc(nulls_last=True)],
        "-price": [F("starting_price").desc(nulls_last=True)],
    }

    def filter_queryset(self, request, queryset, view):
        ordering = self.OPTIONS.get(request.query_params.get("ordering"))
        return queryset.order_by(*ordering, "id") if ordering else queryset


class CategoryListView(ListAPIView):
    permission_classes = [AllowAny]
    pagination_class = None
    serializer_class = CategorySerializer

    def get_queryset(self):
        return categories_with_count().filter(is_active=True).order_by("order", "name")


class BotListView(ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = BotListSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, BotOrdering]
    filterset_class = BotFilter
    search_fields = ["name", "tagline", "description"]

    def get_queryset(self):
        return public_bots()


class BotDetailView(RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = BotDetailSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return public_bots().prefetch_related(
            Prefetch("plans", queryset=Plan.objects.filter(is_active=True), to_attr="active_plans"),
            "faqs",
            "gallery",
        )


class PlanDetailView(RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = PlanDetailSerializer
    queryset = Plan.objects.filter(is_active=True, bot__is_active=True).select_related("bot")
