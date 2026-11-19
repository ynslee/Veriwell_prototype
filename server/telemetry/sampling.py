"""Keep trace IDs across services without accepting client sampling decisions."""

from opentelemetry.sdk.trace.sampling import ParentBased, Sampler, SamplingResult, TraceIdRatioBased
from opentelemetry.trace import get_current_span


class IngressSampler(Sampler):
    def __init__(self, ratio: float, production: bool) -> None:
        self.root = TraceIdRatioBased(ratio)
        self.local = ParentBased(self.root)
        self.production = production

    def should_sample(
        self,
        parent_context,
        trace_id,
        name,
        kind=None,
        attributes=None,
        links=None,
        trace_state=None,
    ) -> SamplingResult:
        parent = get_current_span(parent_context).get_span_context()
        sampler = self.root if self.production and parent.is_remote else self.local
        return sampler.should_sample(
            parent_context, trace_id, name, kind, attributes, links, trace_state
        )

    def get_description(self) -> str:
        return "VeriWellIngressSampler"
