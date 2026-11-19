#!/usr/bin/env python3
"""Synthetic mobile → Django → PostgreSQL trace, then verify it in Tempo via Grafana."""

import base64
import json
import os
import secrets
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

api = os.environ.get("SMOKE_API_URL", "http://127.0.0.1:8000")
collector = os.environ.get("SMOKE_OTLP_URL", "http://127.0.0.1:4318")
grafana = os.environ.get("SMOKE_GRAFANA_URL", "http://127.0.0.1:3000")
trace_id, span_id, client_span_id = (
    secrets.token_hex(16),
    secrets.token_hex(8),
    secrets.token_hex(8),
)
started = time.time_ns()
request = Request(
    api + "/api/v1/auth/token/",
    data=json.dumps(
        {"email": "telemetry-smoke@example.invalid", "password": "synthetic-only-password"}
    ).encode(),
    headers={
        "Content-Type": "application/json",
        "Authorization": "Bearer synthetic-only-token",
        "traceparent": f"00-{trace_id}-{client_span_id}-01",
    },
)
try:
    response = urlopen(request, timeout=10)
except HTTPError as error:
    response = error
if response.headers.get("X-Trace-Id") != trace_id:
    raise SystemExit(
        "FAIL: no matching X-Trace-Id. Enable OTel and dev sampling=1, and check the API URL."
    )
if response.status not in {400, 401}:
    raise SystemExit(
        f"FAIL: expected a synthetic login rejection (400/401), received {response.status}; check migrations."
    )
payload = {
    "resourceSpans": [
        {
            "resource": {
                "attributes": [
                    {"key": "service.name", "value": {"stringValue": "veriwell-mobile"}},
                    {"key": "veriwell.runtime", "value": {"stringValue": "web"}},
                    {"key": "service.version", "value": {"stringValue": "smoke"}},
                ]
            },
            "scopeSpans": [
                {
                    "scope": {"name": "veriwell.smoke"},
                    "spans": [
                        {
                            "traceId": trace_id,
                            "spanId": span_id,
                            "name": "auth.sign_in",
                            "kind": 1,
                            "startTimeUnixNano": str(started),
                            "endTimeUnixNano": str(time.time_ns()),
                        },
                        {
                            "traceId": trace_id,
                            "spanId": client_span_id,
                            "parentSpanId": span_id,
                            "name": "POST /api/v1/auth/token",
                            "kind": 3,
                            "startTimeUnixNano": str(started),
                            "endTimeUnixNano": str(time.time_ns()),
                            "attributes": [
                                {"key": "http.request.method", "value": {"stringValue": "POST"}}
                            ],
                        },
                    ],
                }
            ],
        }
    ]
}
with urlopen(
    Request(
        collector + "/v1/traces",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
    ),
    timeout=5,
):
    pass
credentials = base64.b64encode(
    (
        os.environ.get("GRAFANA_USER", "admin") + ":" + os.environ.get("GRAFANA_PASSWORD", "admin")
    ).encode()
).decode()
query = Request(
    grafana + f"/api/datasources/proxy/uid/tempo/api/traces/{trace_id}",
    headers={"Authorization": "Basic " + credentials, "Accept": "application/json"},
)
deadline = time.monotonic() + 45
while time.monotonic() < deadline:
    try:
        with urlopen(query, timeout=3) as result:
            data = json.load(result)
        spans = [
            span
            for batch in data.get("batches", data.get("resourceSpans", []))
            for group in batch.get("scopeSpans", batch.get("instrumentationLibrarySpans", []))
            for span in group.get("spans", [])
        ]
        kinds = {span.get("kind") for span in spans}
        databases = [
            span
            for span in spans
            if any(
                attr.get("key") == "db.system.name"
                and attr.get("value", {}).get("stringValue") == "postgresql"
                for attr in span.get("attributes", [])
            )
        ]
        # Tempo's JSON API may emit enum names or numeric SpanKind values.
        if (
            any(kind in kinds for kind in (2, "SPAN_KIND_SERVER"))
            and databases
            and any(span.get("name") == "auth.sign_in" for span in spans)
        ):

            def hex_id(value):
                return value.lower() if len(value) in {16, 32} else base64.b64decode(value).hex()

            server = next(span for span in spans if span.get("kind") in (2, "SPAN_KIND_SERVER"))
            assert hex_id(server.get("parentSpanId", "")) == client_span_id, (
                "Server is not a child of the mobile HTTP span"
            )
            assert all(
                hex_id(db.get("parentSpanId", "")) == hex_id(server["spanId"]) for db in databases
            ), "DB span is not a request child"
            raw = json.dumps(data)
            for forbidden in (
                "telemetry-smoke@example.invalid",
                "synthetic-only-password",
                "synthetic-only-token",
                "db.query.text",
                "db.statement",
            ):
                if forbidden in raw:
                    raise SystemExit(
                        "FAIL: sensitive synthetic marker or SQL text found in stored trace"
                    )
            print(
                f"PASS mobile → Django → PostgreSQL trace {trace_id}; synthetic credentials and SQL text absent"
            )
            break
    except (HTTPError, TimeoutError, OSError):
        pass
    time.sleep(1)
else:
    raise SystemExit(f"FAIL: trace {trace_id} did not contain all spans within 45 seconds")
