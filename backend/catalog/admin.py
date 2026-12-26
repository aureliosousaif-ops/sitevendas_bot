from django.contrib import admin

from .models import Bot, BotFAQ, BotImage, Category, Plan


class PlanInline(admin.TabularInline):
    model = Plan
    extra = 0


@admin.register(Bot)
class BotAdmin(admin.ModelAdmin):
    list_display = ["name", "category", "is_active", "is_featured", "order"]
    search_fields = ["name", "slug"]
    prepopulated_fields = {"slug": ["name"]}
    inlines = [PlanInline]


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "order", "is_active"]
    prepopulated_fields = {"slug": ["name"]}


admin.site.register([Plan, BotFAQ, BotImage])
