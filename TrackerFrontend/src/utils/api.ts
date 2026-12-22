import type { AppData, AppMode } from '../types';

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '');

/** Backend sync is optional: disabled when VITE_API_URL is not set. */
export const apiEnabled = !!BASE;

/** Returns the server copy, null if none exists, or undefined if unreachable. */
export const fetchRemote = async (mode: AppMode): Promise<AppData | null | undefined> => {
  if (!BASE) return undefined;
  try {
    const res = await fetch(`${BASE}/api/data/${mode}`);
    if (res.status === 404) return null;
    if (!res.ok) return undefined;
    return (await res.json()) as AppData;
  } catch {
    return undefined;
  }
};

export const pushRemote = async (mode: AppMode, data: AppData): Promise<boolean> => {
  if (!BASE) return false;
  try {
    const res = await fetch(`${BASE}/api/data/${mode}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      keepalive: JSON.stringify(data).length < 60_000,
    });
    return res.ok;
  } catch {
    return false;
  }
};
