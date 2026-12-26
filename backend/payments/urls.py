from django.urls import path

from . import views

urlpatterns = [path("webhooks/mercadopago/", views.MercadoPagoWebhookView.as_view())]
