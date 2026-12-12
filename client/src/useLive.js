import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from './api.js';

const socket = io();

// Fetch data and refetch whenever the server says something changed
export function useLive(path, id) {
  const [state, setState] = useState({ data: null, error: '' });
  const reload = useCallback(
    () => api(path).then((data) => setState({ data, error: '' }), (e) => setState({ data: null, error: e.message })),
    [path]
  );
  useEffect(() => {
    setState({ data: null, error: '' });
    reload();
    const onChange = (changed) => { if (!id || changed === id) reload(); };
    socket.on('changed', onChange);
    socket.on('connect', reload);
    return () => { socket.off('changed', onChange); socket.off('connect', reload); };
  }, [reload, id]);
  return { ...state, setData: (data) => setState({ data, error: '' }) };
}

export const when = (date) =>
  new Date(date + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
