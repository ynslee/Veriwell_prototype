"""Exclude probes and honor the mobile opt-out before auto-instrumentation runs."""

import logging
from contextvars import ContextVar

from asgiref.sync import iscoroutinefunction, markcoroutinefunction
from opentelemetry.instrumentation.utils import suppress_instrumentation

from telemetry.privacy import excluded

_opt_out: ContextVar[bool] = ContextVar("telemetry_opt_out", default=False)
logger = logging.getLogger("veriwell.request")


def opted_out() -> bool:
    return _opt_out.get()


class PrivacyMiddleware:
    sync_capable = True
    async_capable = True

    def __init__(self, get_response):
        self.get_response = get_response
        self.is_async = iscoroutinefunction(get_response)
        if self.is_async:
            markcoroutinefunction(self)

    def __call__(self, request):
        if self.is_async:
            return self.__acall__(request)
        disabled = excluded(request.path) or request.headers.get("X-Telemetry-Opt-Out") == "1"
        token = _opt_out.set(disabled)
        try:
            if disabled:
                with suppress_instrumentation():
                    return self.get_response(request)
            return self.get_response(request)
        finally:
            _opt_out.reset(token)

    async def __acall__(self, request):
        disabled = excluded(request.path) or request.headers.get("X-Telemetry-Opt-Out") == "1"
        token = _opt_out.set(disabled)
        try:
            if disabled:
                with suppress_instrumentation():
                    return await self.get_response(request)
            return await self.get_response(request)
        finally:
            _opt_out.reset(token)


def response_hook(span, request, response):
    if opted_out():
        return
    ctx = span.get_span_context()
    if ctx.is_valid:
        response["X-Trace-Id"] = f"{ctx.trace_id:032x}"
    route = getattr(getattr(request, "resolver_match", None), "route", None) or "unmatched"
    method = (
        request.method
        if request.method in {"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"}
        else "_OTHER"
    )
    logger.info(
        "request.completed",
        extra={
            "event": "request.completed",
            "telemetry": {
                "http.request.method": method,
                "http.route": route,
                "http.response.status_code": response.status_code,
            },
        },
    )
