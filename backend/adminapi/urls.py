from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("categories", views.CategoryViewSet, "admin-category")
router.register("bots", views.BotViewSet, "admin-bot")
router.register("plans", views.PlanViewSet, "admin-plan")
router.register("bot-faqs", views.BotFAQViewSet, "admin-botfaq")
router.register("bot-images", views.BotImageViewSet, "admin-botimage")
router.register("customers", views.CustomerViewSet, "admin-customer")
router.register("orders", views.OrderViewSet, "admin-order")
router.register("payments", views.PaymentViewSet, "admin-payment")
router.register("refunds", views.RefundViewSet, "admin-refund")
router.register("webhook-events", views.WebhookEventViewSet, "admin-webhook")
router.register("subscriptions", views.SubscriptionViewSet, "admin-subscription")
router.register("coupons", views.CouponViewSet, "admin-coupon")
router.register("testimonials", views.TestimonialViewSet, "admin-testimonial")
router.register("faqs", views.FAQViewSet, "admin-faq")
router.register("tickets", views.TicketViewSet, "admin-ticket")
router.register("audit-logs", views.AuditLogViewSet, "admin-audit")

urlpatterns = [
    path("dashboard/", views.DashboardView.as_view()),
    path("payments/<int:pk>/refund/", views.RefundPaymentView.as_view()),
    path("tickets/<int:pk>/reply/", views.TicketViewSet.as_view({"post": "reply"})),
    path("settings/", views.SettingsView.as_view()),
    path("settings/test-mercadopago/", views.TestMercadoPagoView.as_view()),
    path("team/", views.TeamView.as_view()),
    path("reports/sales.csv", views.SalesReportView.as_view()),
    path("reports/payments.csv", views.PaymentsReportView.as_view()),
    *router.urls,
]
