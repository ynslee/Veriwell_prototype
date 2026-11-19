"""Safe JSON stdout and an independent, recursion-safe OTLP logging bridge."""

import json
import logging
import os
from datetime import UTC, datetime
from typing import Any

from opentelemetry import trace

from telemetry.privacy import attributes, safe_event


def payload(record: logging.LogRecord) -> dict[str, Any]:
    from telemetry.bootstrap import environment

    context = trace.get_current_span().get_span_context()
    data: dict[str, Any] = {
        "timestamp": datetime.fromtimestamp(record.created, UTC).isoformat(),
        "severity": record.levelname,
        "logger": record.name,
        "service.name": os.environ.get("OTEL_SERVICE_NAME", "veriwell-backend"),
        "service.version": os.environ.get("APP_RELEASE", "0.1.0-dev"),
        "deployment.environment.name": environment(),
        # Never format arbitrary messages/args: exceptions and access logs can contain PII.
        "event": safe_event(record),
        "trace_id": f"{context.trace_id:032x}" if context.is_valid else None,
        "span_id": f"{context.span_id:016x}" if context.is_valid else None,
        **attributes(getattr(record, "telemetry", None)),
    }
    if record.exc_info and record.exc_info[0]:
        data["error.type"] = record.exc_info[0].__name__
    return data


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        return json.dumps(payload(record), separators=(",", ":"))


class OtlpHandler(logging.Handler):
    """Exporter diagnostics stay on stdout; sending them to OTLP causes export loops."""

    def emit(self, record: logging.LogRecord) -> None:
        if record.name.startswith(
            (
                "opentelemetry",
                "urllib3",
                "requests",
                "httpx",
                "httpcore",
                "sentry_sdk",
                # These run outside Django's request context. Our completion log replaces them.
                "django.request",
                "django.server",
                "django.security",
                "uvicorn.access",
            )
        ):
            return
        from telemetry.bootstrap import log_provider
        from telemetry.middleware import opted_out

        if log_provider is None or opted_out():
            return
        from opentelemetry._logs import SeverityNumber

        severities = {
            10: SeverityNumber.DEBUG,
            20: SeverityNumber.INFO,
            30: SeverityNumber.WARN,
            40: SeverityNumber.ERROR,
            50: SeverityNumber.FATAL,
        }
        data = payload(record)
        log_provider.get_logger("veriwell").emit(
            timestamp=int(record.created * 1_000_000_000),
            severity_number=severities.get(record.levelno, SeverityNumber.INFO),
            severity_text=record.levelname,
            body=data.pop("event"),
            attributes={k: v for k, v in data.items() if v is not None},
        )
