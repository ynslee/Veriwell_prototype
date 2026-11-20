"""Only traceparent crosses ingress; tracestate/baggage are untrusted payloads."""

from opentelemetry.propagators.textmap import default_getter
from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator


class TraceParentPropagator(TraceContextTextMapPropagator):
    @property
    def fields(self):
        return {"traceparent"}

    def extract(self, carrier, context=None, getter=default_getter):
        values = getter.get(carrier, "traceparent")
        safe = {"traceparent": values[0]} if values and len(values) == 1 else {}
        return super().extract(safe, context=context)
