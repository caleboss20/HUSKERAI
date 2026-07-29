import AsyncStorage from '@react-native-async-storage/async-storage';
import { emitSessionExpired } from './authEvents';
import type { AuthTokensResponse } from './types';

const ACCESS_TOKEN_KEY = '@husker/accessToken';
const REFRESH_TOKEN_KEY = '@husker/refreshToken';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080/api/v1';

export class ApiClientError extends Error {
  status: number;
  fieldErrors: { field: string; message: string }[] | null;

  constructor(
    status: number,
    message: string,
    fieldErrors: { field: string; message: string }[] | null = null,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type ApiEnvelope<T> = { success: boolean; data: T; message: string | null };
type ApiErrorBody = {
  message: string;
  fieldErrors?: { field: string; message: string }[] | null;
};

let accessToken: string | null = null;
let refreshToken: string | null = null;
let hydrated = false;
let hydratePromise: Promise<void> | null = null;
let refreshInFlight: Promise<string> | null = null;

async function ensureHydrated() {
  if (hydrated) return;
  if (!hydratePromise) {
    hydratePromise = (async () => {
      try {
        const [storedAccess, storedRefresh] = await Promise.all([
          AsyncStorage.getItem(ACCESS_TOKEN_KEY),
          AsyncStorage.getItem(REFRESH_TOKEN_KEY),
        ]);
        accessToken = storedAccess;
        refreshToken = storedRefresh;
      } finally {
        hydrated = true;
      }
    })();
  }
  await hydratePromise;
}

export async function setTokens(tokens: { accessToken: string; refreshToken: string }) {
  accessToken = tokens.accessToken;
  refreshToken = tokens.refreshToken;
  hydrated = true;
  await AsyncStorage.multiSet([
    [ACCESS_TOKEN_KEY, tokens.accessToken],
    [REFRESH_TOKEN_KEY, tokens.refreshToken],
  ]);
}

export async function clearTokens() {
  accessToken = null;
  refreshToken = null;
  hydrated = true;
  await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
}

export async function hasStoredSession(): Promise<boolean> {
  await ensureHydrated();
  return Boolean(refreshToken);
}

/** For the client-side logout call, which best-effort revokes this specific refresh token. */
export async function getStoredRefreshToken(): Promise<string | null> {
  await ensureHydrated();
  return refreshToken;
}

async function refreshAccessToken(): Promise<string> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    if (!refreshToken) {
      await clearTokens();
      emitSessionExpired();
      throw new ApiClientError(401, 'Session expired');
    }
    try {
      const response = await performFetch(
        `${API_BASE_URL}/auth/refresh`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        },
        DEFAULT_TIMEOUT_MS,
      );
      const body = (await response.json()) as ApiEnvelope<AuthTokensResponse> | ApiErrorBody;
      if (!response.ok || !('data' in body)) {
        await clearTokens();
        emitSessionExpired();
        throw new ApiClientError(response.status, 'Session expired');
      }
      await setTokens(body.data);
      return body.data.accessToken;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** false for endpoints that don't require (or must not send) auth, e.g. register/login. */
  auth?: boolean;
};

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

// Plain fetch() has no default timeout - against an unreachable host (wrong LAN IP, firewalled
// port, backend down) it hangs until the OS-level TCP timeout, which can be a minute or more,
// making "network error" appear to take forever. Bound every request explicitly instead.
const DEFAULT_TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 45_000;

async function performFetch(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    if (controller.signal.aborted) {
      throw new ApiClientError(0, 'The server is taking too long to respond. Check your connection and try again.');
    }
    throw new ApiClientError(0, 'Could not reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const body = text ? (JSON.parse(text) as ApiEnvelope<T> | ApiErrorBody) : null;

  if (!response.ok) {
    const message =
      body && 'message' in body && body.message ? body.message : `Request failed (${response.status})`;
    const fieldErrors = body && 'fieldErrors' in body ? (body.fieldErrors ?? null) : null;
    throw new ApiClientError(response.status, message, fieldErrors);
  }

  if (!body || !('data' in body)) return undefined as T;
  return body.data;
}

/** JSON request against the API, with automatic access-token attach + one-time refresh-and-retry on 401. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  await ensureHydrated();
  const { method = 'GET', body, query, auth = true } = options;

  const doFetch = async (token: string | null) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth && token) headers.Authorization = `Bearer ${token}`;
    return performFetch(
      buildUrl(path, query),
      {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      },
      DEFAULT_TIMEOUT_MS,
    );
  };

  let response = await doFetch(accessToken);

  if (response.status === 401 && auth && accessToken) {
    const newToken = await refreshAccessToken();
    response = await doFetch(newToken);
  }

  return parseResponse<T>(response);
}

/** Multipart request (file upload) with the same auth-attach + refresh-and-retry behavior. */
export async function apiUpload<T>(
  path: string,
  form: FormData,
  options: { method?: 'POST' | 'PUT' | 'PATCH' } = {},
): Promise<T> {
  await ensureHydrated();
  const method = options.method ?? 'POST';

  const doFetch = async (token: string | null) => {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    // Content-Type intentionally omitted - fetch sets the multipart boundary itself.
    return performFetch(buildUrl(path), { method, headers, body: form }, UPLOAD_TIMEOUT_MS);
  };

  let response = await doFetch(accessToken);

  if (response.status === 401 && accessToken) {
    const newToken = await refreshAccessToken();
    response = await doFetch(newToken);
  }

  return parseResponse<T>(response);
}
