from django.contrib import admin

from .models import AuditLog, SiteFAQ, StoreSettings, Testimonial


@admin.register(StoreSettings)
class StoreSettingsAdmin(admin.ModelAdmin):
    # Segredos não são editáveis nem exibidos aqui: use PATCH /api/admin/settings/.
    def has_add_permission(self, request):
        return not StoreSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ["created_at", "actor", "action", "target_type", "target_id", "ip"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


admin.site.register([Testimonial, SiteFAQ])
