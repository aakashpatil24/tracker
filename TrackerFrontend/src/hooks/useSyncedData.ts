import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AppData, AppMode } from '../types';
import { fetchRemote, pushRemote, setApiKey, type RemoteDoc } from '../utils/api';
import {
  hasStoredData,
  loadFromStorage,
  loadSyncMeta,
  migrate,
  parseStored,
  saveSyncMeta,
  saveToStorage,
  storageKeyFor,
} from '../utils/storage';
import { decideSync } from '../utils/sync';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'unauthorized' | 'conflict';

const SAVE_DELAY_MS = 300;
const PUSH_DELAY_MS = 1500;

/**
 * AppData for one mode: persisted to localStorage (debounced, flushed when the tab is
 * hidden/closed), shared with other open tabs, and synced with the backend using the
 * server's version number (optimistic locking) — never by comparing device clocks.
 * The caller must remount (key) when `mode` changes.
 */
export const useSyncedData = (mode: AppMode) => {
  const storageKey = storageKeyFor(mode);
  const [data, setData] = useState<AppData>(() => loadFromStorage(storageKey));
  const [saveFailed, setSaveFailed] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [conflict, setConflict] = useState<RemoteDoc | null>(null);

  const latest = useRef(data);
  // State object already in localStorage (initial load, server copy, other tab) → not saved/pushed again
  const persisted = useRef(data);
  const unsaved = useRef(false); // local edit not yet written to localStorage
  const pristine = useRef(!hasStoredData(storageKey)); // fresh browser, no edits yet
  const busy = useRef(false); // a request is in flight
  const pushTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useLayoutEffect(() => {
    latest.current = data;
  }, [data]);

  const engine = useMemo(() => {
    const writeLocal = () => {
      if (!unsaved.current) return;
      unsaved.current = false;
      persisted.current = latest.current;
      setSaveFailed(!saveToStorage(latest.current, storageKey));
      const meta = loadSyncMeta(mode);
      if (meta) saveSyncMeta(mode, { ...meta, dirty: true });
    };

    const adopt = (remote: RemoteDoc) => {
      const next = migrate(remote.data);
      persisted.current = latest.current = next;
      unsaved.current = false;
      setSaveFailed(!saveToStorage(next, storageKey));
      saveSyncMeta(mode, { version: remote.version, dirty: false });
      setData(next);
      setConflict(null);
      setSyncStatus('synced');
    };

    const askUser = (remote: RemoteDoc) => {
      setConflict(remote);
      setSyncStatus('conflict');
    };

    // Decide between the server copy and ours: adopt it, push ours, or ask the user
    const reconcile = (remote: RemoteDoc | null) => {
      if (!remote) {
        saveSyncMeta(mode, { version: 0, dirty: true });
        return void push();
      }
      const meta = loadSyncMeta(mode);
      switch (decideSync(remote, latest.current, meta, unsaved.current, pristine.current)) {
        case 'push':
          return void push();
        case 'adopt':
          return adopt(remote);
        case 'in-sync':
          saveSyncMeta(mode, { version: remote.version, dirty: unsaved.current });
          setConflict(null);
          return setSyncStatus('synced');
        case 'conflict':
          return askUser(remote);
        case 'ignore':
          return;
      }
    };

    const schedulePush = () => {
      clearTimeout(pushTimer.current);
      pushTimer.current = setTimeout(() => void push(), PUSH_DELAY_MS);
    };

    const push = async (keepalive = false) => {
      clearTimeout(pushTimer.current);
      if (busy.current) return schedulePush();
      const meta = loadSyncMeta(mode);
      if (!meta?.dirty) return;
      busy.current = true;
      setSyncStatus('syncing');
      const sent = latest.current;
      const res = await pushRemote(mode, sent, meta.version, keepalive);
      busy.current = false;
      if (res.ok) {
        const changed = unsaved.current || latest.current !== sent;
        saveSyncMeta(mode, { version: res.remote.version, dirty: changed });
        setSyncStatus('synced');
        if (changed) schedulePush();
      } else if (res.reason === 'conflict') reconcile(res.remote);
      else setSyncStatus(res.reason);
    };

    const sync = async () => {
      if (busy.current) return;
      busy.current = true;
      setSyncStatus((s) => (s === 'conflict' ? s : 'syncing'));
      const res = await fetchRemote(mode);
      busy.current = false;
      if (res.ok) reconcile(res.remote);
      else setSyncStatus(res.reason);
    };

    const flush = () => {
      writeLocal();
      if (loadSyncMeta(mode)?.dirty) void push(true);
    };

    return { writeLocal, adopt, push, schedulePush, sync, flush };
  }, [mode, storageKey]);

  // Debounced local save so rapid edits / note typing don't thrash localStorage
  useEffect(() => {
    if (data === persisted.current) return;
    unsaved.current = true;
    pristine.current = false;
    const id = setTimeout(() => {
      engine.writeLocal();
      engine.schedulePush();
    }, SAVE_DELAY_MS);
    return () => clearTimeout(id);
  }, [data, engine]);

  // Sync on start, when the tab becomes visible again and when the network comes back;
  // flush pending edits when the tab is hidden/closed or the provider unmounts (mode switch)
  useEffect(() => {
    void engine.sync();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') engine.flush();
      else void engine.sync();
    };
    const onOnline = () => void engine.sync();
    // beforeunload is unreliable on mobile; pagehide / hidden cover tab switches and app backgrounding
    window.addEventListener('pagehide', engine.flush);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', engine.flush);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
      engine.flush();
    };
  }, [engine]);

  // Keep several open tabs in sync (otherwise the last tab to save wins silently)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== storageKey || e.storageArea !== localStorage) return;
      const next = parseStored(e.newValue, storageKey);
      persisted.current = latest.current = next;
      unsaved.current = false;
      setData(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [storageKey]);

  const resolveConflict = useCallback(
    (keep: 'server' | 'local') => {
      if (!conflict) return;
      if (keep === 'server') return engine.adopt(conflict);
      saveSyncMeta(mode, { version: conflict.version, dirty: true });
      setConflict(null);
      void engine.push();
    },
    [conflict, engine, mode],
  );

  const setSyncKey = useCallback(
    (key: string) => {
      setApiKey(key);
      void engine.sync();
    },
    [engine],
  );

  return {
    data,
    setData,
    saveFailed,
    syncStatus,
    resolveConflict,
    setSyncKey,
    retrySync: engine.sync,
  };
};
