from rest_framework.exceptions import APIException


class MealError(APIException):
    def __init__(self, code: str, message: str, *, status: int = 422) -> None:
        self.status_code = status
        self.api_code = code
        self.api_message = message
        self.api_details: dict[str, object] = {}
        super().__init__(detail=message, code=code)
