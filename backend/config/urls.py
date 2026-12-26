from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/account/", include("accounts.account_urls")),
    path("api/catalog/", include("catalog.urls")),
    path("api/site/", include("core.urls")),
    path("api/orders/", include("sales.urls")),
    path("api/payments/", include("payments.urls")),
    path("api/admin/", include("adminapi.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
