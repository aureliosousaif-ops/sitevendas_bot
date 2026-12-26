"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

/** GET simples com estados de carregamento/erro e recarga manual. path=null não busca. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Caminho cuja resposta (ou erro) está em data/error; diferente do atual = carregando.
  const [settled, setSettled] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    api<T>(path, { signal: ctrl.signal })
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: Error) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setSettled(path);
      });
    return () => ctrl.abort();
  }, [path]);

  const reload = useCallback(async () => {
    if (!path) return;
    setRefreshing(true);
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRefreshing(false);
      setSettled(path);
    }
  }, [path]);

  const loading = Boolean(path) && (settled !== path || (refreshing && data === null));
  return { data, error, loading, reload, setData };
}
