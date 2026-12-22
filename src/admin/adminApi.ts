import { markAdminMutation, resolveApiUrl } from '../utils/apiBase';

export async function apiRequest<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((options.headers as Record<string, string>) || {}),
  };

  const res = await fetch(resolveApiUrl(url), {
    ...options,
    credentials: 'include',
    headers,
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    const message =
      (typeof json?.error === 'string' && json.error) ||
      `Request failed with status ${res.status}`;
    const err = new Error(message) as Error & { status?: number; data?: Record<string, unknown> };
    err.status = res.status;
    err.data = json;
    throw err;
  }

  const method = String(options.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    markAdminMutation();
  }

  return json as T;
}
