// Thin fetch wrapper for client components talking to the /api/v1 routes.
// Client-safe: no server-only imports.

const CSRF_COOKIE_NAME = "csrf_token";
const CSRF_HEADER_NAME = "x-csrf-token";

export interface ApiErrorBody {
  error: { code: string; message: string };
}

export class ApiRequestError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

// middleware.ts requires this header on every mutating /api/v1 request from
// a signed-in session (lib/auth/csrf.ts's double-submit check) — reading it
// straight from document.cookie is the point of that cookie not being
// HttpOnly. Harmless to attach on a GET too, so this doesn't branch on method.
function readCsrfCookie(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|; )${CSRF_COOKIE_NAME}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const csrfToken = readCsrfCookie();
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(csrfToken ? { [CSRF_HEADER_NAME]: csrfToken } : {}),
      ...init?.headers,
    },
    credentials: "same-origin",
  });

  if (!response.ok) {
    let body: ApiErrorBody | undefined;
    try {
      body = await response.json();
    } catch {
      // ignore - fall through to generic message
    }
    throw new ApiRequestError(body?.error.code ?? "UNKNOWN", body?.error.message ?? `Request failed (${response.status}).`);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
