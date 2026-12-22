import type { AppData, AppMode } from '../types';

// Called directly from the browser; the backend handles CORS.
// VITE_API_URL is required for production builds (checked in vite.config.ts).
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const TIMEOUT_MS = 60_000; // Render free-tier cold starts can take ~50 s
const KEEPALIVE_MAX_BYTES = 60_000; // browsers cap keepalive request bodies at 64 KB
// Deliberately outside the "oa-tracker" prefix so raw data exports never contain it
const API_KEY_STORAGE = 'tracker-api-key';

export interface RemoteDoc {
  data: AppData;
  version: number;
}
export type SyncFailure = 'offline' | 'unauthorized';
export type FetchResult =
  | { ok: true; remote: RemoteDoc | null }
  | { ok: false; reason: SyncFailure };
export type PushResult =
  | { ok: true; remote: RemoteDoc }
  | { ok: false; reason: 'conflict'; remote: RemoteDoc | null }
  | { ok: false; reason: SyncFailure };

export const getApiKey = (): string => {
  try {
    return localStorage.getItem(API_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
};

export const setApiKey = (key: string): void => {
  try {
    localStorage.setItem(API_KEY_STORAGE, key.trim());
  } catch {
    /* storage unavailable: key lasts until reload */
  }
};

const toDoc = (v: unknown): RemoteDoc | null => {
  const d = v as Partial<RemoteDoc> | null;
  return d && typeof d === 'object' && typeof d.version === 'number' && d.data && typeof d.data === 'object'
    ? { data: d.data, version: d.version }
    : null;
};

const send = async (
  mode: AppMode,
  init: RequestInit = {},
): Promise<Response | SyncFailure> => {
  const key = getApiKey();
  try {
    const res = await fetch(`${API_URL}/api/data/${mode}`, {
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
      },
      signal: init.keepalive ? undefined : AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.status === 401 ? 'unauthorized' : res;
  } catch {
    return 'offline';
  }
};

/** Server copy for a mode (null if nothing stored yet). */
export const fetchRemote = async (mode: AppMode): Promise<FetchResult> => {
  const res = await send(mode);
  if (typeof res === 'string') return { ok: false, reason: res };
  if (res.status === 404) return { ok: true, remote: null };
  const doc = res.ok ? toDoc(await res.json().catch(() => null)) : null;
  return doc ? { ok: true, remote: doc } : { ok: false, reason: 'offline' };
};

/**
 * Save `data` if the server is still at `version` (optimistic locking).
 * `keepalive` lets the request outlive the page (tab close); only for small bodies.
 */
export const pushRemote = async (
  mode: AppMode,
  data: AppData,
  version: number,
  keepalive = false,
): Promise<PushResult> => {
  const body = JSON.stringify({ data, version });
  const res = await send(mode, {
    method: 'PUT',
    body,
    keepalive: keepalive && body.length <= KEEPALIVE_MAX_BYTES,
  });
  if (typeof res === 'string') return { ok: false, reason: res };
  const json: unknown = await res.json().catch(() => null);
  if (res.status === 409)
    return { ok: false, reason: 'conflict', remote: toDoc((json as { current?: unknown } | null)?.current) };
  const doc = res.ok ? toDoc(json) : null;
  return doc ? { ok: true, remote: doc } : { ok: false, reason: 'offline' };
};
