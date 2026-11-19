"""Per-worker initialization shared by web entry points and future task workers."""

import atexit
import logging
import os
import threading
import uuid

from opentelemetry import metrics, trace
from opentelemetry.sdk.resources import Resource

from telemetry.privacy import SAFE_ATTRIBUTES, eu_dsn, sentry_event

_pid: int | None = None
_lock = threading.Lock()
log_provider = None


def environment() -> str:
    return os.environ.get("APP_ENVIRONMENT") or (
        "development"
        if os.environ.get("DJANGO_DEBUG", "").lower() in {"1", "true", "yes", "on"}
        else "production"
    )


def enabled() -> bool:
    return os.environ.get("TELEMETRY_ENABLED", "true").lower() not in {"0", "false", "off", "no"}


def initialize() -> None:
    """Call before get_asgi_application/get_wsgi_application, never in AppConfig.ready."""
    global _pid
    with _lock:
        if _pid == os.getpid():
            return
        _pid = os.getpid()
        if not enabled():
            return
        try:
            _initialize()
        except Exception:
            # Telemetry must not keep the application from starting. Never print config.
            logging.getLogger("telemetry.bootstrap").error("Telemetry initialization failed")


def _initialize() -> None:
    global log_provider
    env = environment()
    endpoint = os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT", "").strip()
    traces_endpoint = os.environ.get("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT", "").strip()
    if endpoint or traces_endpoint:
        os.environ.setdefault("OTEL_SEMCONV_STABILITY_OPT_IN", "http,database")
        from opentelemetry.exporter.otlp.proto.http._log_exporter import OTLPLogExporter
        from opentelemetry.exporter.otlp.proto.http.metric_exporter import OTLPMetricExporter
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
        from opentelemetry.instrumentation.django import DjangoInstrumentor
        from opentelemetry.instrumentation.psycopg import PsycopgInstrumentor
        from opentelemetry.propagate import set_global_textmap
        from opentelemetry.sdk._logs import LoggerProvider
        from opentelemetry.sdk._logs.export import BatchLogRecordProcessor
        from opentelemetry.sdk.metrics import MeterProvider
        from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
        from opentelemetry.sdk.metrics.view import View
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor

        from telemetry.export import SafeSpanExporter
        from telemetry.middleware import response_hook
        from telemetry.propagation import TraceParentPropagator
        from telemetry.sampling import IngressSampler

        production = env not in {"development", "local", "test"}
        ratio = float(os.environ.get("OTEL_TRACES_SAMPLER_ARG") or ("0.1" if production else "1"))
        if not 0 <= ratio <= 1:
            raise ValueError("Invalid trace sampling ratio")
        # Explicit resource: no automatic host, process, or environment detectors.
        resource = Resource(
            {
                "service.name": os.environ.get("OTEL_SERVICE_NAME", "veriwell-backend"),
                "service.version": os.environ.get("APP_RELEASE", "0.1.0-dev"),
                "deployment.environment.name": env,
                "service.instance.id": str(uuid.uuid4()),
            }
        )
        provider = TracerProvider(resource=resource, sampler=IngressSampler(ratio, production))
        provider.add_span_processor(
            BatchSpanProcessor(
                SafeSpanExporter(OTLPSpanExporter(timeout=3)),
                max_queue_size=512,
                max_export_batch_size=64,
                schedule_delay_millis=5000,
            )
        )
        trace.set_tracer_provider(provider)
        # No baggage: do not carry client-supplied user data to instrumentation.
        set_global_textmap(TraceParentPropagator())
        atexit.register(provider.shutdown)
        if endpoint:
            meter_provider = MeterProvider(
                resource=resource,
                metric_readers=[
                    PeriodicExportingMetricReader(
                        OTLPMetricExporter(timeout=3), export_interval_millis=15000
                    )
                ],
                views=[View(instrument_name="*", attribute_keys=set(SAFE_ATTRIBUTES))],
            )
            metrics.set_meter_provider(meter_provider)
            log_provider = LoggerProvider(resource=resource)
            log_provider.add_log_record_processor(
                BatchLogRecordProcessor(
                    OTLPLogExporter(timeout=3),
                    max_queue_size=512,
                    max_export_batch_size=64,
                )
            )
            atexit.register(meter_provider.shutdown)
            atexit.register(log_provider.shutdown)
        DjangoInstrumentor().instrument(
            middleware_position=1,
            response_hook=response_hook,
            excluded_urls=r"/(healthz|readyz)/?($|\?),/health/(live|ready)/?($|\?),/static/",
        )
        from django.conf import settings

        settings.MIDDLEWARE = [
            "telemetry.django.DjangoMiddleware"
            if middleware.startswith("opentelemetry.instrumentation.django.middleware.")
            else middleware
            for middleware in settings.MIDDLEWARE
        ]
        PsycopgInstrumentor().instrument(capture_parameters=False, enable_commenter=False)
    _initialize_sentry(env)


def _initialize_sentry(env: str) -> None:
    dsn = eu_dsn(os.environ.get("SENTRY_DSN", "").strip())
    if not dsn:
        return
    import sentry_sdk
    from sentry_sdk.integrations.django import DjangoIntegration
    from sentry_sdk.integrations.excepthook import ExcepthookIntegration
    from sentry_sdk.integrations.threading import ThreadingIntegration

    from telemetry.middleware import opted_out

    def before_send(event, hint):
        if opted_out():
            return None
        ctx = trace.get_current_span().get_span_context()
        if ctx.is_valid:
            event.setdefault("tags", {}).update(
                {"otel.trace_id": f"{ctx.trace_id:032x}", "otel.span_id": f"{ctx.span_id:016x}"}
            )
        return sentry_event(event, hint)

    sentry_sdk.init(
        dsn=dsn,
        environment=env,
        release=os.environ.get("APP_RELEASE", "0.1.0-dev"),
        default_integrations=False,
        auto_enabling_integrations=False,
        integrations=[
            DjangoIntegration(middleware_spans=False, signals_spans=False, cache_spans=False),
            ExcepthookIntegration(),
            ThreadingIntegration(),
        ],
        send_default_pii=False,
        max_request_body_size="never",
        include_local_variables=False,
        include_source_context=False,
        traces_sample_rate=None,
        profiles_sample_rate=None,
        trace_propagation_targets=[],
        max_breadcrumbs=0,
        before_send=before_send,
    )
