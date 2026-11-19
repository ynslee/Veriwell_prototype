"""Opt-out adapter for the pinned Django instrumentor (0.66b2).

Its middleware ignores SDK suppression for HTTP spans and metrics. Skip all its
hooks for opted-out requests; suppression in PrivacyMiddleware still covers DB.
This small use of a private SDK class must be reverified on instrumentor upgrades.
"""

from opentelemetry.instrumentation.django.middleware.otel_middleware import _DjangoMiddleware

from telemetry.middleware import opted_out


class DjangoMiddleware(_DjangoMiddleware):
    def process_request(self, request):
        if not opted_out():
            return super().process_request(request)

    def process_response(self, request, response):
        if opted_out():
            return response
        return super().process_response(request, response)

    def process_view(self, request, view_func, view_args, view_kwargs):
        if not opted_out():
            return super().process_view(request, view_func, view_args, view_kwargs)

    def process_exception(self, request, exception):
        if not opted_out():
            return super().process_exception(request, exception)
