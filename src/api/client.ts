/**
 * Vite embeds VITE_* at build/dev start time.
 * - Local: set VITE_API_URL=http://localhost:4003 (or your BE port)
 * - Production (API on another host): https://filefreeqmsfoundry.com
 * - Same nginx host (FE + /api proxy): leave VITE_API_URL empty → relative /api/...
 */
const raw = import.meta.env.VITE_API_URL;
const API_URL = (
  typeof raw === "string" ? raw.trim() : "http://localhost:4003"
).replace(/\/$/, "");

export function apiUrl(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  if (!API_URL) return p;
  return `${API_URL}${p}`;
}

export async function parseJson<T = unknown>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(
      (data && typeof data === "object" && "error" in data && data.error) ||
        `Request failed (${res.status})`
    );
  }
  return data;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(apiUrl(path), {
    ...init,
    headers,
    credentials: "include",
  });
}
