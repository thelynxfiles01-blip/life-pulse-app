import { getIdToken } from './auth';

type ApiResponse<T = any> = { data: T; status: number };

async function request<T = any>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
  const token = await getIdToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error || data?.message || `Request failed (${response.status}).`) as Error & {
      status?: number;
      response?: { data: unknown; status: number };
    };
    error.status = response.status;
    error.response = { data, status: response.status };
    throw error;
  }
  return { data, status: response.status };
}

export const api = {
  get: <T = any>(path: string) => request<T>('GET', path),
  post: <T = any>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T = any>(path: string, body?: unknown) => request<T>('PUT', path, body),
};
