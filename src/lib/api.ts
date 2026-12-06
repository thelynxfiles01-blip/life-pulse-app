import { getIdToken } from './auth';

type ApiResponse<T = any> = { data: T; status: number };

async function request<T = any>(method: string, path: string, body?: unknown, authToken?: string | null): Promise<ApiResponse<T>> {
  const token = authToken === undefined ? await getIdToken() : authToken;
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
  get: <T = any>(path: string, authToken?: string | null) => request<T>('GET', path, undefined, authToken),
  post: <T = any>(path: string, body?: unknown, authToken?: string | null) => request<T>('POST', path, body, authToken),
  put: <T = any>(path: string, body?: unknown, authToken?: string | null) => request<T>('PUT', path, body, authToken),
};
