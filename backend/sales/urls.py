from django.urls import path

from . import views

urlpatterns = [
    path("", views.OrderListCreateView.as_view()),
    path("validate-coupon/", views.ValidateCouponView.as_view()),
    path("<uuid:uuid>/", views.OrderDetailView.as_view()),
    path("<uuid:uuid>/pay/", views.OrderPayView.as_view()),
    path("<uuid:uuid>/cancel/", views.OrderCancelView.as_view()),
]
