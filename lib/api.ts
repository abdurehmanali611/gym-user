// API client: JWT in localStorage, silent refresh on 401, typed errors.
const RAW = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
// The contract says the env value ends in /api; tolerate it being the bare origin.
export const API_URL = /\/api\/?$/.test(RAW) ? RAW.replace(/\/$/, "") : RAW.replace(/\/$/, "") + "/api";

const ACCESS = "gu_access";
const REFRESH = "gu_refresh";

export const tokens = {
  get access() {
    return typeof window === "undefined" ? null : localStorage.getItem(ACCESS);
  },
  get refresh() {
    return typeof window === "undefined" ? null : localStorage.getItem(REFRESH);
  },
  set(access: string, refresh?: string) {
    localStorage.setItem(ACCESS, access);
    if (refresh) localStorage.setItem(REFRESH, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};

const BLOCKED = "gu_blocked";
export const blockedNotice = {
  get: () => (typeof window === "undefined" ? null : sessionStorage.getItem(BLOCKED)),
  set: (message: string) => sessionStorage.setItem(BLOCKED, message),
  clear: () => sessionStorage.removeItem(BLOCKED),
};

export class ApiError extends Error {
  status: number;
  code?: string;
  errors?: Record<string, string[] | string>;
  /** The whole error body, for answers that carry more than a message. */
  data?: Record<string, unknown>;
  constructor(status: number, message: string, code?: string, errors?: Record<string, string[] | string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
  /** First message for a field, if the backend reported one. */
  field(name: string): string | undefined {
    const v = this.errors?.[name];
    return Array.isArray(v) ? v[0] : v;
  }
}

type AuthEvent = "tenant_locked" | "signed_out";
type Listener = (e: AuthEvent) => void;
const listeners = new Set<Listener>();
export function onAuthEvent(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
const emit = (e: AuthEvent) => listeners.forEach((l) => l(e));

let refreshing: Promise<boolean> | null = null;
async function refreshAccess(): Promise<boolean> {
  const refresh = tokens.refresh;
  if (!refresh) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { access: string; refresh?: string };
      tokens.set(data.access, data.refresh);
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => {
        refreshing = null;
      }, 0);
    }
  })();
  return refreshing;
}

export type Query = Record<string, string | number | boolean | null | undefined>;

export function qs(params?: Query): string {
  if (!params) return "";
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : "";
}

function labelOf(k: string) {
  const s = k.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export async function api<T = unknown>(
  path: string,
  opts: { method?: string; body?: unknown; params?: Query; auth?: boolean } = {},
  retried = false,
): Promise<T> {
  const { method = "GET", body, params, auth = true } = opts;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth && tokens.access) headers.Authorization = `Bearer ${tokens.access}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}${qs(params)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.", "network");
  }
  if (res.status === 401 && auth && !retried) {
    if (await refreshAccess()) return api<T>(path, opts, true);
    tokens.clear();
    emit("signed_out");
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const d = (data ?? {}) as { detail?: string; code?: string; errors?: Record<string, string[] | string> };
    if (res.status === 403 && d.code === "tenant_locked") emit("tenant_locked");
    // A locked or suspended branch: end the session and carry the reason to the sign-in page.
    if (res.status === 403 && d.code === "access_blocked") {
      tokens.clear();
      blockedNotice.set(d.detail || "Access is blocked.");
      if (auth) emit("signed_out");
    }
    // DRF default validation shape: {field: [msg]} without our wrapper.
    let errors = d.errors;
    if (!errors && data && typeof data === "object" && res.status === 400 && !d.detail) {
      errors = data as Record<string, string[] | string>;
    }
    let message = d.detail || (res.status >= 500 ? "Something went wrong on the server." : "Request failed.");
    if (errors && (!d.detail || d.code === "validation_error")) {
      const first = Object.entries(errors)[0];
      if (first) {
        const m = Array.isArray(first[1]) ? first[1][0] : first[1];
        message = first[0] === "non_field_errors" || first[0] === "detail" ? String(m) : `${labelOf(first[0])}: ${m}`;
      }
    }
    const failed = new ApiError(res.status, message, d.code, errors);
    failed.data = d as Record<string, unknown>;
    throw failed;
  }
  return data as T;
}

export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };

/** Fetch every page of a list endpoint (page size 50). Capped to avoid runaway loops. */
export async function apiAll<T>(path: string, params?: Query, maxPages = 20): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const r = await api<Page<T> | T[]>(path, { params: { ...params, page } });
    if (Array.isArray(r)) return r;
    out.push(...r.results);
    if (!r.next) break;
  }
  return out;
}

export function errMsg(e: unknown): string {
  return e instanceof ApiError ? e.message : "Something went wrong.";
}
