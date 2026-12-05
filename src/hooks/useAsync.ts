import { useCallback, useEffect, useRef, useState } from 'react';
import { RepoError } from '../data/repository';

export interface AsyncState<T> { data: T | null; loading: boolean; error: unknown; reload: () => void; setData: (d: T | null) => void }

/** Loads data via an async function; re-runs when deps change. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fnRef.current().then(
      (d) => { if (!cancelled) { setData(d); setLoading(false); } },
      (e) => { if (!cancelled) { setError(e); setLoading(false); } },
    );
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((x) => x + 1), []);
  return { data, loading, error, reload, setData };
}

export function errorCode(e: unknown): { code: string; message: string; params?: Record<string, string | number> } {
  if (e instanceof RepoError) return { code: e.code, message: e.message, params: e.params };
  return { code: 'unknown', message: e instanceof Error ? e.message : String(e) };
}
