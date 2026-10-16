from typing import cast

from django.contrib.auth.models import User
from django.db import connection
from rest_framework import status
from rest_framework.generics import GenericAPIView
from rest_framework.request import Request
from rest_framework.response import Response

from accounts.models import AccountProfile


class UserScopedAPIView(GenericAPIView):
    def initial(self, request: Request, *args: object, **kwargs: object) -> None:
        super().initial(request, *args, **kwargs)
        user = cast(User, request.user)
        profile = AccountProfile.objects.only("public_id").get(user_id=user.pk)
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT set_config('veriwell.user_id', %s, true)",
                [str(profile.public_id)],
            )

    @staticmethod
    def no_content() -> Response:
        return Response(status=status.HTTP_204_NO_CONTENT)
