from rest_framework import serializers

from core.api import MediaURLField

from .models import Bot, BotFAQ, BotImage, Category, Plan


class CategorySerializer(serializers.ModelSerializer):
    bot_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "description", "bot_count"]


class PlanSerializer(serializers.ModelSerializer):
    billing_period_label = serializers.CharField(source="get_billing_period_display", read_only=True)

    class Meta:
        model = Plan
        fields = [
            "id", "name", "billing_period", "billing_period_label",
            "price", "min_days", "description", "features", "is_highlighted",
        ]


class PlanDetailSerializer(PlanSerializer):
    bot = serializers.SerializerMethodField()

    class Meta(PlanSerializer.Meta):
        fields = PlanSerializer.Meta.fields + ["bot"]

    def get_bot(self, obj):
        bot = obj.bot
        return {
            "id": bot.id,
            "name": bot.name,
            "slug": bot.slug,
            "image": bot.image.url if bot.image else None,
            "tagline": bot.tagline,
            "asks_activation_whatsapp": bot.asks_activation_whatsapp,
        }


class BotFAQSerializer(serializers.ModelSerializer):
    class Meta:
        model = BotFAQ
        fields = ["id", "question", "answer"]


class BotImageSerializer(serializers.ModelSerializer):
    image = MediaURLField()

    class Meta:
        model = BotImage
        fields = ["id", "image", "caption"]


class BotListSerializer(serializers.ModelSerializer):
    image = MediaURLField()
    category = serializers.SerializerMethodField()
    features = serializers.SerializerMethodField()
    starting_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    plans_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Bot
        fields = [
            "id", "name", "slug", "tagline", "image", "category", "features",
            "starting_price", "plans_count", "is_featured", "integration_type",
        ]

    def get_category(self, obj):
        category = obj.category
        return CategorySerializer(category).data if category and category.is_active else None

    def get_features(self, obj):
        return obj.features[:4]


class BotDetailSerializer(BotListSerializer):
    plans = PlanSerializer(source="active_plans", many=True)
    faqs = BotFAQSerializer(many=True)
    gallery = BotImageSerializer(many=True)

    class Meta(BotListSerializer.Meta):
        fields = BotListSerializer.Meta.fields + [
            "description", "compatibility", "requirements", "activation_instructions",
            "documentation_url", "demo_url", "plans", "faqs", "gallery",
        ]

    def get_features(self, obj):
        return obj.features
