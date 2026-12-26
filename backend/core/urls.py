from django.urls import path

from . import views

urlpatterns = [
    path("settings/", views.SettingsView.as_view()),
    path("testimonials/", views.TestimonialListView.as_view()),
    path("faqs/", views.FAQListView.as_view()),
    path("plans-overview/", views.PlansOverviewView.as_view()),
]
