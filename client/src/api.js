export async function api(path, { method = 'GET', body } = {}) {
  const token = sessionStorage.getItem('token');
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({ error: 'Server se baat nahi ho payi' }));
  if (!res.ok) {
    if (res.status === 401 && path !== '/login') window.dispatchEvent(new Event('logout'));
    throw new Error(data.error);
  }
  return data;
}
