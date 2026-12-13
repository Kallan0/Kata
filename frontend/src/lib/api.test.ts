import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_STORAGE_KEY, apiFetch, normalizeApiBase, setAuthToken } from './api';

describe('normalizeApiBase', () => {
  it('appends /api when omitted and strips trailing slashes', () => {
    expect(normalizeApiBase(undefined)).toBe('/api');
    expect(normalizeApiBase('')).toBe('/api');
    expect(normalizeApiBase('https://kata-backend-m0av.onrender.com')).toBe(
      'https://kata-backend-m0av.onrender.com/api',
    );
    expect(normalizeApiBase('https://kata-backend-m0av.onrender.com/')).toBe(
      'https://kata-backend-m0av.onrender.com/api',
    );
    expect(normalizeApiBase('https://kata-backend-m0av.onrender.com/api/')).toBe(
      'https://kata-backend-m0av.onrender.com/api',
    );
  });
});

describe('apiFetch Bearer fallback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('attaches Authorization Bearer token when stored and clears it on 401', async () => {
    setAuthToken('jwt-token-123');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Authentication required' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    await apiFetch('/events');
    const firstCallHeaders = fetchSpy.mock.calls[0][1]?.headers as Headers;
    expect(firstCallHeaders.get('Authorization')).toBe('Bearer jwt-token-123');

    await expect(apiFetch('/events')).rejects.toThrow(/authentication required/i);
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
  });
});
