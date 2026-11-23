import json
import logging
import os
import subprocess
import sys
from unittest.mock import Mock, patch

import pytest
import sentry_sdk
from django.core.signals import got_request_exception
from django.db import connection
from django.test import Client, override_settings
from django.urls import path
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.sdk.trace.sampling import Decision
from opentelemetry.trace import NonRecordingSpan, SpanContext, TraceFlags
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from sentry_sdk.transport import Transport

from telemetry.export import SafeSpanExporter
from telemetry.logging import JsonFormatter, OtlpHandler
from telemetry.privacy import eu_dsn, sentry_event
from telemetry.propagation import TraceParentPropagator
from telemetry.sampling import IngressSampler


class FailureView(APIView):
    authentication_classes: list[type] = []
    permission_classes = [AllowAny]

    def get(self, _request):
        raise RuntimeError("fake@example.test secret-password")


class ValidationView(FailureView):
    def get(self, _request):
        raise ValidationError({"email": "fake@example.test"})


class DatabaseView(FailureView):
    def get(self, _request):
        with connection.cursor() as cursor:
            cursor.execute("SELECT %s::text", ["fake@example.test"])
        return Response({"status": "ok"})


urlpatterns = [
    path("api/v1/meals/fail", FailureView.as_view()),
    path("api/v1/meals/validate", ValidationView.as_view()),
    path("probe", DatabaseView.as_view()),
]


@override_settings(ROOT_URLCONF=__name__)
@pytest.mark.django_db
def test_drf_does_not_swallow_unexpected_exceptions():
    seen = Mock()
    got_request_exception.connect(seen, weak=False)
    try:
        with pytest.raises(RuntimeError):
            Client().get("/api/v1/meals/fail")
        assert seen.call_count == 1
        response = Client().get("/api/v1/meals/validate")
        assert response.status_code == 422
        assert seen.call_count == 1
    finally:
        got_request_exception.disconnect(seen)


@pytest.mark.parametrize("remote_sampled", [False, True])
def test_remote_sampling_flag_cannot_force_production_sampling(remote_sampled):
    parent = SpanContext(
        123, 456, is_remote=True, trace_flags=TraceFlags(1 if remote_sampled else 0)
    )
    ctx = trace.set_span_in_context(NonRecordingSpan(parent))
    assert IngressSampler(0, True).should_sample(ctx, 123, "GET").decision == Decision.DROP
    assert (
        IngressSampler(1, True).should_sample(ctx, 123, "GET").decision
        == Decision.RECORD_AND_SAMPLE
    )


def test_ingress_discards_vendor_state_and_baggage():
    context = TraceParentPropagator().extract(
        {
            "traceparent": "00-1234567890abcdef1234567890abcdef-1234567890abcdef-01",
            "tracestate": "email=fake@example.test",
            "baggage": "password=secret-password",
        }
    )
    span_context = trace.get_current_span(context).get_span_context()
    assert span_context.is_valid
    assert not span_context.trace_state


def test_span_export_removes_sql_and_exception_messages():
    sink = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(SafeSpanExporter(sink)))
    with provider.get_tracer("test").start_as_current_span("SELECT fake@example.test") as span:
        span.set_attributes(
            {
                "db.system.name": "postgresql",
                "db.operation.name": "SELECT",
                "db.query.text": "SELECT 'fake@example.test'",
                "db.statement.parameters": "secret-password",
                "url.full": "http://test/?password=secret-password",
            }
        )
        span.record_exception(ValueError("secret-password"))
    exported = sink.get_finished_spans()[0]
    assert exported.name == "SELECT"
    assert exported.attributes == {"db.system.name": "postgresql", "db.operation.name": "SELECT"}
    assert not exported.events
    provider.shutdown()


def test_json_logging_does_not_format_sensitive_messages():
    record = logging.LogRecord(
        "django.request", logging.ERROR, "", 0, "password=%s", ("secret-password",), None
    )
    result = JsonFormatter().format(record)
    assert "secret-password" not in result
    assert json.loads(result)["event"] == "application.log"


@pytest.mark.parametrize(
    "name",
    [
        "opentelemetry.exporter.otlp",
        "urllib3.connectionpool",
        "requests",
        "httpx",
        "httpcore",
        "sentry_sdk",
    ],
)
def test_exporter_logs_are_not_reexported(name):
    provider = Mock()
    with patch("telemetry.bootstrap.log_provider", provider):
        OtlpHandler().emit(logging.LogRecord(name, logging.ERROR, "", 0, "export failed", (), None))
    provider.get_logger.assert_not_called()


def test_sentry_redacts_bodies_locals_source_and_identity():
    event = {
        "release": "test",
        "environment": "test",
        "request": {"data": "secret-password"},
        "user": {"email": "fake@example.test"},
        "extra": {"password": "secret-password"},
        "exception": {
            "values": [
                {
                    "type": "ValueError",
                    "value": "fake@example.test",
                    "stacktrace": {
                        "frames": [
                            {
                                "filename": "app.py",
                                "lineno": 5,
                                "vars": {"password": "secret-password"},
                                "context_line": "secret-password",
                            }
                        ]
                    },
                }
            ]
        },
    }
    clean = sentry_event(event, {})
    assert "secret-password" not in json.dumps(clean)
    assert "fake@example.test" not in json.dumps(clean)
    assert clean["exception"]["values"][0]["stacktrace"]["frames"] == [
        {"filename": "app.py", "lineno": 5}
    ]
    assert eu_dsn("https://public@o1.ingest.sentry.io/1") == ""
    assert eu_dsn("https://public@o1.ingest.de.sentry.io/1")


@pytest.mark.django_db
@override_settings(ROOT_URLCONF=__name__)
def test_sentry_captures_one_unexpected_error_with_release_and_trace(monkeypatch):
    from telemetry.bootstrap import _initialize_sentry

    events = []

    class MemoryTransport(Transport):
        def capture_envelope(self, envelope):
            event = envelope.get_event()
            if event:
                events.append(event)

    monkeypatch.setenv("SENTRY_DSN", "https://public@o1.ingest.de.sentry.io/1")
    monkeypatch.setenv("APP_RELEASE", "backend-test-release")
    real_init = sentry_sdk.init
    with patch("sentry_sdk.init", lambda **kw: real_init(**kw, transport=MemoryTransport)):
        _initialize_sentry("test")
    provider = TracerProvider()
    try:
        with provider.get_tracer("test").start_as_current_span("operation") as span:
            with pytest.raises(RuntimeError):
                Client().get("/api/v1/meals/fail?email=fake@example.test")
            assert len(events) == 1
            assert events[0]["tags"]["otel.trace_id"] == f"{span.get_span_context().trace_id:032x}"
        assert events[0]["release"] == "backend-test-release"
        assert events[0]["environment"] == "test"
        assert "fake@example.test" not in json.dumps(events)
        assert "secret-password" not in json.dumps(events)
        with pytest.raises(RuntimeError):
            Client().get("/api/v1/meals/fail", HTTP_X_TELEMETRY_OPT_OUT="1")
        assert len(events) == 1
    finally:
        sentry_sdk.get_client().close()
        provider.shutdown()


@pytest.mark.django_db(transaction=True)
def test_real_instrumentation_optout_health_metrics_and_worker_identity():
    # Global OTel providers are one-shot. A fresh process verifies real bootstrap,
    # middleware order, psycopg instrumentation and per-worker initialization.
    script = r"""
import json
from unittest.mock import patch
from opentelemetry import trace
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.sdk.metrics.export import InMemoryMetricReader
from opentelemetry.sdk._logs.export import InMemoryLogRecordExporter
sink = InMemorySpanExporter()
reader = InMemoryMetricReader()
with (
    patch("opentelemetry.exporter.otlp.proto.http.trace_exporter.OTLPSpanExporter",
          lambda **kw: sink),
    patch("opentelemetry.sdk.metrics.export.PeriodicExportingMetricReader",
          lambda *a, **kw: reader),
    patch("opentelemetry.exporter.otlp.proto.http._log_exporter.OTLPLogExporter",
          lambda **kw: InMemoryLogRecordExporter()),
):
    from telemetry.bootstrap import initialize
    initialize()
    provider = trace.get_tracer_provider()
    initialize()
    assert trace.get_tracer_provider() is provider
    import django
    django.setup()
    from django.test import Client, override_settings
    with override_settings(ROOT_URLCONF="tests.test_telemetry"):
        client = Client()
        response = client.get("/probe", HTTP_TRACEPARENT=
                              "00-1234567890abcdef1234567890abcdef-1234567890abcdef-01")
        assert response["X-Trace-Id"] == "1234567890abcdef1234567890abcdef"
        provider.force_flush()
        spans = sink.get_finished_spans()
        assert any(s.attributes.get("db.system.name") == "postgresql" for s in spans)
        assert "fake@example.test" not in str([dict(s.attributes) for s in spans])
        count = len(spans)
        # Health URLs are in the normal root config; then verify opt-out on a DB view.
        with override_settings(ROOT_URLCONF="config.urls"):
            for path in ["/healthz", "/readyz", "/health/live", "/health/ready"]:
                r = Client().get(path)
                assert r.status_code == 200 and "X-Trace-Id" not in r
        r = client.get("/probe", HTTP_X_TELEMETRY_OPT_OUT="1")
        assert r.status_code == 200 and "X-Trace-Id" not in r
        provider.force_flush()
        assert len(sink.get_finished_spans()) == count
        metrics = reader.get_metrics_data()
        http_counts = [
            p.count for resource in metrics.resource_metrics for scope in resource.scope_metrics
            for metric in scope.metrics if metric.name == "http.server.request.duration"
            for p in metric.data.data_points
        ]
        assert sum(http_counts) == 1, http_counts
        print("INSTANCE=" + provider.resource.attributes["service.instance.id"])
"""
    env = {
        **os.environ,
        "POSTGRES_DB": connection.settings_dict["NAME"],
        "DJANGO_ALLOWED_HOSTS": "testserver",
        "OTEL_EXPORTER_OTLP_ENDPOINT": "http://127.0.0.1:9",
        "TELEMETRY_ENABLED": "true",
        "APP_ENVIRONMENT": "test",
        "OTEL_TRACES_SAMPLER_ARG": "1",
        "SENTRY_DSN": "",
    }
    ids = []
    for _ in range(2):
        result = subprocess.run(
            [sys.executable, "-c", script], env=env, capture_output=True, text=True, timeout=20
        )
        assert result.returncode == 0, result.stdout + result.stderr
        ids.append(
            next(
                line.removeprefix("INSTANCE=")
                for line in result.stdout.splitlines()
                if line.startswith("INSTANCE=")
            )
        )
    assert ids[0] != ids[1]
