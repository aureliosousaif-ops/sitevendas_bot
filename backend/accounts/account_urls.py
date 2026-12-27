from django.urls import path

from support import views as support

from . import account_views as views

urlpatterns = [
    path("overview/", views.OverviewView.as_view()),
    path("subscriptions/", views.SubscriptionListView.as_view()),
    path("subscriptions/<int:pk>/", views.SubscriptionDetailView.as_view()),
    path("subscriptions/<int:pk>/renew/", views.SubscriptionRenewView.as_view()),
    path("payments/", views.PaymentListView.as_view()),
    path("notifications/", views.NotificationListView.as_view()),
    path("notifications/summary/", views.NotificationSummaryView.as_view()),
    path("notifications/read-all/", views.NotificationReadAllView.as_view()),
    path("notifications/<int:pk>/read/", views.NotificationReadView.as_view()),
    path("tickets/", support.TicketListCreateView.as_view()),
    path("tickets/<int:pk>/", support.TicketDetailView.as_view()),
    path("tickets/<int:pk>/reply/", support.TicketReplyView.as_view()),
]
