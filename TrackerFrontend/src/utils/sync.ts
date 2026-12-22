import type { AppData } from '../types';
import type { RemoteDoc } from './api';
import { migrate, type SyncMeta } from './storage';

// Content comparison; lastModified is restamped on every local save so it's ignored
export const sameContent = (a: AppData, b: AppData): boolean =>
  JSON.stringify({ ...migrate(a), lastModified: '' }) ===
  JSON.stringify({ ...migrate(b), lastModified: '' });

export type SyncAction =
  | 'push' // server has nothing, or only we changed since the last sync
  | 'adopt' // only the server changed (or this browser is fresh)
  | 'in-sync' // same content: just record the server version
  | 'conflict' // both sides changed: ask the user
  | 'ignore'; // stale response (older than what we already synced)

/** Decide between the server copy and the local one. */
export const decideSync = (
  remote: RemoteDoc | null,
  local: AppData,
  meta: SyncMeta | null,
  /** Local edit not yet written to storage. */
  unsaved: boolean,
  /** Nothing was stored in this browser before this session. */
  pristine: boolean,
): SyncAction => {
  if (!remote) return 'push';
  if (meta && remote.version < meta.version) return 'ignore';
  if (sameContent(remote.data, local)) return 'in-sync';
  // Never synced with versions: a fresh browser takes the server copy, otherwise ask
  if (!meta) return pristine ? 'adopt' : 'conflict';
  if (!unsaved && !meta.dirty) return 'adopt';
  if (remote.version === meta.version) return 'push';
  return 'conflict';
};
