"use client";
/* eslint-disable react-hooks/set-state-in-effect -- fetch-on-change hook: loading flag is set when a request starts */

import * as React from "react";
import { api, apiAll, errMsg, type Page, type Query } from "@/lib/api";

export type FetchState<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
};

/** GET `path` (null = skip). Re-fetches when path or params change. */
export function useFetch<T>(path: string | null, params?: Query): FetchState<T> {
  const paramsKey = JSON.stringify(params ?? {});
  const [data, setData] = React.useState<T | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(Boolean(path));
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    if (!path) return;
    let cancelled = false;
    setLoading(true);
    api<T>(path, { params: JSON.parse(paramsKey) as Query })
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(errMsg(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, paramsKey, tick]);

  return { data, error, loading, reload: () => setTick((t) => t + 1) };
}

/** Every row of a list endpoint, for views that total or group the whole list. */
export function useAll<T>(path: string | null, params?: Query): FetchState<T[]> {
  const paramsKey = JSON.stringify(params ?? {});
  const [data, setData] = React.useState<T[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(Boolean(path));
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    if (!path) return;
    let cancelled = false;
    setLoading(true);
    apiAll<T>(path, JSON.parse(paramsKey) as Query)
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(errMsg(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, paramsKey, tick]);

  return { data, error, loading, reload: () => setTick((t) => t + 1) };
}

/** Paginated list (page size 50) with page controls. */
export function useList<T>(path: string | null, params?: Query) {
  const [page, setPage] = React.useState(1);
  const sig = JSON.stringify(params ?? {});
  const [lastSig, setLastSig] = React.useState(sig);
  if (sig !== lastSig) {
    setLastSig(sig);
    setPage(1);
  }
  const s = useFetch<Page<T> | T[]>(path, { ...params, page });
  const rows = Array.isArray(s.data) ? s.data : (s.data?.results ?? []);
  const count = Array.isArray(s.data) ? s.data.length : (s.data?.count ?? 0);
  return { ...s, rows, count, page, setPage, pages: Math.max(1, Math.ceil(count / 50)) };
}
