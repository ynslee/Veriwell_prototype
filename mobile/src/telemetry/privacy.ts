const allowed = new Set([
  "http.request.method", "http.response.status_code", "http.route", "error.type",
  "veriwell.runtime", "veriwell.route", "veriwell.event", "veriwell.outcome"
]);

export function safeAttributes(input: Record<string, unknown> = {}): Record<string, string | number | boolean> {
  return Object.fromEntries(Object.entries(input).filter(([key, value]) => allowed.has(key) &&
    (key !== "veriwell.outcome" || value === "success" || value === "failure") &&
    (typeof value === "boolean" || typeof value === "number" || (typeof value === "string" && value.length <= 120))
  )) as Record<string, string | number | boolean>;
}

// Match complete route shapes, never try to redact arbitrary user strings with regexes.
const routes = [
  /^\/api\/v1\/(auth\/(register|token|token\/refresh|logout)|me)\/?$/,
  /^\/api\/v1\/(glucose-entries|tags|meals|meal-previews|foods|food-providers|nutrient-components|custom-foods|symptoms|today)\/?$/,
  /^\/api\/v1\/me\/(nutrition-display-preferences|today-preferences)\/?$/,
];
export function routeTemplate(url: string): string {
  const path = new URL(url).pathname;
  if (routes.some(pattern => pattern.test(path))) return path.replace(/\/$/, "");
  const detail = path.match(/^\/api\/v1\/(glucose-entries|tags|meals|foods|custom-foods|symptoms)\/[^/]+(\/(revisions|archive|restore|portions|nutrients))?\/?$/);
  if (detail) return `/api/v1/${detail[1]}/{id}${detail[2] ?? ""}`;
  if (/^\/v1\/translations\/[^/]+$/.test(path)) return "/v1/translations/{language}";
  return "unmatched";
}

export function euDsn(value: string | undefined): string | undefined {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && url.hostname.endsWith(".ingest.de.sentry.io") ? value : undefined;
  } catch { return undefined; }
}
