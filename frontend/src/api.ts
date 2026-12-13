// Single place for the backend address.
// Production: set VITE_API_URL in Cloudflare Pages (Settings > Environment variables),
// otherwise the Render service URL below is used.
const PRODUCTION_API = "https://jahan-logistics-api.onrender.com";
const LOCAL_API = "http://127.0.0.1:8000";

export const API_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? PRODUCTION_API : LOCAL_API)
).replace(/\/$/, "");

export const QUOTE_FALLBACK_EMAIL = "Aliraza@jahanlogistics.com.pk";

/** The free backend sleeps when idle; ping it early so it is awake when needed. */
export function wakeBackend() {
  fetch(`${API_URL}/health`).catch(() => undefined);
}

/** fetch + JSON with a readable error message (FastAPI `detail`). */
export async function apiFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError("Cannot reach the server. Please check your connection and try again.", 0);
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = (body as { detail?: unknown }).detail;
    const message =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(". ")
          : "Something went wrong. Please try again.";
    throw new ApiError(message, response.status);
  }
  return body as T;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
