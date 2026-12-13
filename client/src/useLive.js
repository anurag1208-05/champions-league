import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const REFRESH_MS = 5000;

// Fetch data and keep refreshing, so viewers see new scores without reloading
export function useLive(path) {
  const [state, setState] = useState({ data: null, error: '' });
  const reload = useCallback(
    () => api(path).then(
      (data) => setState({ data, error: '' }),
      // ek refresh fail ho to purana score screen pe rehne do
      (e) => setState((old) => (old.data && e.message !== 'Tournament nahi mila' ? old : { data: null, error: e.message }))
    ),
    [path]
  );
  useEffect(() => {
    setState({ data: null, error: '' });
    reload();
    const timer = setInterval(() => { if (!document.hidden) reload(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);
  return { ...state, setData: (data) => setState({ data, error: '' }) };
}

export const when = (date) =>
  new Date(date + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
