"""Use bounded enums for attributes; never put IDs or health values in metrics."""

from opentelemetry import metrics


def operation_counter(name: str):
    if not name.startswith("veriwell."):
        raise ValueError("Business metrics must use the veriwell. namespace")
    return metrics.get_meter("veriwell.business").create_counter(name, unit="{operation}")
