from django.db.models import Prefetch
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import Bot, Plan
from catalog.serializers import PlanSerializer

from .models import SiteFAQ, StoreSettings, Testimonial
from .serializers import PublicSettingsSerializer, SiteFAQSerializer, TestimonialSerializer


class SettingsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(PublicSettingsSerializer(StoreSettings.load()).data)


class TestimonialListView(ListAPIView):
    permission_classes = [AllowAny]
    pagination_class = None
    serializer_class = TestimonialSerializer
    queryset = Testimonial.objects.filter(is_published=True)


class FAQListView(ListAPIView):
    permission_classes = [AllowAny]
    pagination_class = None
    serializer_class = SiteFAQSerializer
    queryset = SiteFAQ.objects.filter(is_active=True)


class PlansOverviewView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        bots = (
            Bot.objects.filter(is_active=True, is_featured=True, plans__is_active=True)
            .distinct()
            .order_by("order", "name")
            .prefetch_related(Prefetch("plans", queryset=Plan.objects.filter(is_active=True), to_attr="active_plans"))
        )
        return Response(
            [
                {
                    "bot": {"name": b.name, "slug": b.slug, "image": b.image.url if b.image else None},
                    "plans": PlanSerializer(b.active_plans, many=True).data,
                }
                for b in bots
            ]
        )
