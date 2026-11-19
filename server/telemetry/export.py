"""Sanitize SDK-generated spans before any network exporter receives them."""

from opentelemetry.sdk.trace import ReadableSpan
from opentelemetry.sdk.trace.export import SpanExporter
from opentelemetry.trace import SpanContext, Status

from telemetry.privacy import attributes


class SafeSpanExporter(SpanExporter):
    def __init__(self, delegate: SpanExporter) -> None:
        self.delegate = delegate

    def export(self, spans):
        clean = []
        for span in spans:
            attrs = attributes(span.attributes)
            # Explicitly remove SQL text/params, exception payloads, links, URLs, and IPs.
            # DB span names are reduced to the operation; request names to known routes.
            if attrs.get("db.system.name") or (span.attributes or {}).get("db.system"):
                name = str(attrs.get("db.operation.name", "query")).split()[0].upper()
            else:
                name = str(attrs.get("http.route", "operation"))
            clean.append(
                ReadableSpan(
                    name=name,
                    context=SpanContext(
                        span.context.trace_id,
                        span.context.span_id,
                        is_remote=False,
                        trace_flags=span.context.trace_flags,
                    )
                    if span.context
                    else None,
                    parent=span.parent,
                    resource=span.resource,
                    attributes=attrs,
                    events=(),
                    links=(),
                    kind=span.kind,
                    status=Status(span.status.status_code),
                    start_time=span.start_time,
                    end_time=span.end_time,
                    instrumentation_scope=span.instrumentation_scope,
                )
            )
        return self.delegate.export(clean)

    def shutdown(self):
        self.delegate.shutdown()

    def force_flush(self, timeout_millis=30000):
        return self.delegate.force_flush(timeout_millis)
