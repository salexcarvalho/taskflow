from __future__ import annotations

from collections import defaultdict
from threading import Lock
from time import perf_counter
from typing import Callable

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response


class EndpointMetrics:
    def __init__(self) -> None:
        self._lock = Lock()
        self._requests: dict[tuple[str, str, int], int] = defaultdict(int)
        self._latency: dict[tuple[str, str], dict[str, float]] = defaultdict(
            lambda: {"count": 0.0, "sum_ms": 0.0, "max_ms": 0.0}
        )

    def observe(self, *, method: str, path: str, status_code: int, latency_ms: float) -> None:
        key = (method, path, status_code)
        latency_key = (method, path)
        with self._lock:
            self._requests[key] += 1
            bucket = self._latency[latency_key]
            bucket["count"] += 1
            bucket["sum_ms"] += latency_ms
            bucket["max_ms"] = max(bucket["max_ms"], latency_ms)

    def render_prometheus(self) -> str:
        lines = [
            "# HELP taskflow_http_requests_total Total HTTP requests by endpoint.",
            "# TYPE taskflow_http_requests_total counter",
        ]
        with self._lock:
            request_items = sorted(self._requests.items())
            latency_items = sorted(self._latency.items())

        for (method, path, status_code), count in request_items:
            lines.append(
                'taskflow_http_requests_total{method="%s",path="%s",status="%s"} %s'
                % (method, path, status_code, count)
            )

        lines.extend(
            [
                "# HELP taskflow_http_request_latency_ms_sum Sum of HTTP request latencies in milliseconds.",
                "# TYPE taskflow_http_request_latency_ms_sum counter",
                "# HELP taskflow_http_request_latency_ms_count Count of HTTP request latency observations.",
                "# TYPE taskflow_http_request_latency_ms_count counter",
                "# HELP taskflow_http_request_latency_ms_max Maximum observed HTTP request latency in milliseconds.",
                "# TYPE taskflow_http_request_latency_ms_max gauge",
            ]
        )
        for (method, path), values in latency_items:
            lines.append(
                'taskflow_http_request_latency_ms_sum{method="%s",path="%s"} %.3f'
                % (method, path, values["sum_ms"])
            )
            lines.append(
                'taskflow_http_request_latency_ms_count{method="%s",path="%s"} %d'
                % (method, path, int(values["count"]))
            )
            lines.append(
                'taskflow_http_request_latency_ms_max{method="%s",path="%s"} %.3f'
                % (method, path, values["max_ms"])
            )
        return "\n".join(lines) + "\n"


metrics = EndpointMetrics()


class MetricsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        start = perf_counter()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            return response
        finally:
            route = request.scope.get("route")
            path = getattr(route, "path", None) or request.url.path
            if path != "/metrics":
                metrics.observe(
                    method=request.method,
                    path=path,
                    status_code=status_code,
                    latency_ms=(perf_counter() - start) * 1000,
                )
