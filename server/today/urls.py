from django.urls import path

from today.views import TodayPreferencesView, TodayView

urlpatterns = [
    path("today", TodayView.as_view()),
    path("me/today-preferences", TodayPreferencesView.as_view()),
]
