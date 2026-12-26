from django.urls import path

from . import views

urlpatterns = [
    path("categories/", views.CategoryListView.as_view()),
    path("bots/", views.BotListView.as_view()),
    path("bots/<slug:slug>/", views.BotDetailView.as_view()),
    path("plans/<int:pk>/", views.PlanDetailView.as_view()),
]
