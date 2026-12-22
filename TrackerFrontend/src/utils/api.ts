import axios from 'axios';
import type { AppData, AppMode } from '../types';

// Called directly from the browser; the backend handles CORS.
const http = axios.create({ baseURL: 'http://localhost:4000/api', timeout: 15_000 });

/** Returns the server copy, null if none exists, or undefined if unreachable. */
export const fetchRemote = async (mode: AppMode): Promise<AppData | null | undefined> => {
  try {
    const res = await http.get<AppData>(`/data/${mode}`, {
      validateStatus: (s) => s === 200 || s === 404,
    });
    return res.status === 404 ? null : res.data;
  } catch {
    return undefined;
  }
};

export const pushRemote = async (mode: AppMode, data: AppData): Promise<boolean> => {
  try {
    await http.put(`/data/${mode}`, data);
    return true;
  } catch {
    return false;
  }
};
