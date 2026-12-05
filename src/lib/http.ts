// Calls to this site's own API (/api/...), with the signed-in reader's token when there is one.
import { TOKEN_KEY } from '../cloud/api.ts';
import { API_URL } from '../config.ts';
import { readerId } from './readerId.ts';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code = '',
  ) {
    super(message);
  }
}

/** `asReader` sends this browser's random id (for likes), which only the community needs. */
export async function call<T>(method: string, path: string, body?: unknown, asReader = false): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(asReader ? { 'X-Reader-Id': readerId() } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('No connection. Check your internet and try again', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status === 401 ? 'Please sign in again' : data?.error?.message || 'Something went wrong. Please try again', res.status, data?.error?.code || '');
  }
  return data as T;
}
