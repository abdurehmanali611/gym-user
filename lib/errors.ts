import { ApiError } from "@/lib/api";

/** Flatten a backend validation error into {field: message}. */
export function fieldErrors(err: unknown): Record<string, string> {
  const m: Record<string, string> = {};
  if (err instanceof ApiError && err.errors) {
    for (const [k, v] of Object.entries(err.errors)) m[k] = Array.isArray(v) ? v.join(" ") : String(v);
  }
  return m;
}
