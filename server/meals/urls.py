from django.urls import path

from meals import views

urlpatterns = [
    path("food-providers", views.ProviderListView.as_view()),
    path("nutrient-components", views.ComponentListView.as_view()),
    path("foods", views.FoodSearchView.as_view()),
    path("foods/barcode/<str:code>", views.BarcodeView.as_view()),
    path("foods/<uuid:food_id>", views.FoodDetailView.as_view()),
    path("custom-foods", views.CustomFoodCollectionView.as_view()),
    path("custom-foods/<uuid:custom_id>", views.CustomFoodDetailView.as_view()),
    path("meal-previews", views.MealPreviewView.as_view()),
    path("meals", views.MealCollectionView.as_view()),
    path("meals/<uuid:meal_id>", views.MealDetailView.as_view()),
    path("meals/<uuid:meal_id>/copy", views.MealCopyView.as_view()),
    path("meals/<uuid:meal_id>/revisions", views.MealRevisionsView.as_view()),
    path("meals/<uuid:meal_id>/revisions/<int:revision>", views.MealRevisionView.as_view()),
    path("symptoms", views.SymptomsView.as_view()),
    path("me/nutrition-display-preferences", views.DisplayPreferencesView.as_view()),
]
