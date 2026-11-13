from typing import cast

from django.utils.module_loading import import_string

from meals.errors import MealError
from meals.models import FoodProvider
from meals.providers.base import NutritionProvider


def adapter_for(provider: FoodProvider) -> NutritionProvider:
    if not provider.adapter_key.startswith("meals.providers."):
        raise MealError("PROVIDER_UNAVAILABLE", "Provider adapter is not configured.", status=503)
    try:
        return cast(NutritionProvider, import_string(provider.adapter_key)())
    except (ImportError, AttributeError, TypeError) as error:
        raise MealError(
            "PROVIDER_UNAVAILABLE", "Provider adapter is unavailable.", status=503
        ) from error
