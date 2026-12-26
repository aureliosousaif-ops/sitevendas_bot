from django.contrib import admin

from .models import Coupon, Order, Subscription


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["number", "user", "bot_name", "total", "status", "created_at"]
    list_filter = ["status"]
    search_fields = ["user__email", "bot_name", "uuid"]

    # Estado financeiro só muda via Mercado Pago / API administrativa.
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


admin.site.register([Coupon, Subscription])
