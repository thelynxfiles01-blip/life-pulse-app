import { getIdToken, refreshIdTokenFor } from './auth';

type ApiResponse<T = any> = { data: T; status: number };

async function request<T = any>(method: string, path: string, body?: unknown, authToken?: string | null): Promise<ApiResponse<T>> {
  let token = authToken === undefined ? await getIdToken() : authToken;
  const send = async (bearer: string | null) => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (bearer) headers.Authorization = `Bearer ${bearer}`;
    const response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  };
  let { response, data } = await send(token);
  if (response.status === 401 && token && data?.category === 'firebase_token_expired') {
    token = await refreshIdTokenFor(token);
    if (token) ({ response, data } = await send(token));
  }
  if (!response.ok) {
    const error = new Error(data?.error || data?.message || `Request failed (${response.status}).`) as Error & {
      status?: number;
      category?: string;
      response?: { data: unknown; status: number };
    };
    error.status = response.status;
    error.category = typeof data?.category === 'string' ? data.category : undefined;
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
