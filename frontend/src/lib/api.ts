export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: Record<string, string[]>;
  public readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    message: string,
    details?: Record<string, string[]>,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const isAuthCheck = path === '/auth/me' || path === '/auth/login' || path === '/auth/register';
    if (response.status === 401 && !isAuthCheck && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const retryAfterHeader = response.headers.get('retry-after');
    const parsedRetry = retryAfterHeader ? Number(retryAfterHeader) : NaN;
    const retryAfterSeconds =
      Number.isFinite(parsedRetry) && parsedRetry > 0 ? Math.ceil(parsedRetry) : undefined;

    const message = data?.error || `Request failed with status ${response.status}`;
    throw new ApiError(response.status, message, data?.details, retryAfterSeconds);
  }

  return data as T;
}
