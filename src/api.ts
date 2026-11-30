export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNextDays(count = 7): Array<{ value: string; label: string }> {
  const result: Array<{ value: string; label: string }> = [];
  for (let i = 0; i < count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const value = `${y}-${m}-${day}`;
    const label =
      i === 0
        ? `Today (${d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })})`
        : i === 1
          ? `Tomorrow (${d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })})`
          : d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
    result.push({ value, label });
  }
  return result;
}
