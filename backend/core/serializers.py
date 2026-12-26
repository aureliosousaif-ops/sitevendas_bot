from rest_framework import serializers

from .api import MediaURLField
from .models import SiteFAQ, StoreSettings, Testimonial

BUSINESS_FIELDS = [
    "business_name", "legal_name", "document", "support_whatsapp",
    "support_email", "instagram_url", "address", "about",
]


class PublicSettingsSerializer(serializers.ModelSerializer):
    payments_enabled = serializers.SerializerMethodField()

    class Meta:
        model = StoreSettings
        fields = BUSINESS_FIELDS + ["payments_enabled"]

    def get_payments_enabled(self, obj):
        return bool(obj.mp_access_token)


class TestimonialSerializer(serializers.ModelSerializer):
    avatar = MediaURLField()

    class Meta:
        model = Testimonial
        fields = ["id", "name", "role", "content", "rating", "avatar"]


class SiteFAQSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteFAQ
        fields = ["id", "question", "answer", "category"]
