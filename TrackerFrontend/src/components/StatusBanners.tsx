import { useState } from "react";
import { useAttendance } from "../context/attendanceCore";
import { parseDate } from "../utils/dateUtils";
import { X } from "./Icons";

const BACKUP_REMINDER_DAYS = 14;
const DAY_MS = 86_400_000;

/** App-wide warnings: failed saves, sync problems (persistent) and an overdue-backup reminder (dismissible). */
const StatusBanners = () => {
  const {
    saveFailed,
    lastBackup,
    data,
    exportData,
    today,
    syncStatus,
    resolveConflict,
    setSyncKey,
    retrySync,
  } = useAttendance();
  const [backupDismissed, setBackupDismissed] = useState(false);
  const [keyInput, setKeyInput] = useState("");

  const hasData = Object.keys(data.entries).length > 0;
  const daysSinceBackup = lastBackup
    ? Math.floor(
        (parseDate(today).getTime() - new Date(lastBackup).getTime()) / DAY_MS,
      )
    : null;
  const backupDue =
    hasData &&
    !backupDismissed &&
    (daysSinceBackup === null || daysSinceBackup >= BACKUP_REMINDER_DAYS);

  const syncProblem =
    syncStatus === "offline" ||
    syncStatus === "unauthorized" ||
    syncStatus === "conflict";
  if (!saveFailed && !backupDue && !syncProblem) return null;

  return (
    <div className="space-y-2 mb-4">
      {syncStatus === "conflict" && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
        >
          <strong>Data was changed on another device too.</strong> Choose which
          copy to keep — the other one is replaced.{" "}
          <span className="inline-flex flex-wrap gap-3 mt-1">
            <button
              onClick={() => resolveConflict("server")}
              className="underline font-semibold hover:text-white"
            >
              Use server copy
            </button>
            <button
              onClick={() => resolveConflict("local")}
              className="underline font-semibold hover:text-white"
            >
              Keep this device&apos;s copy
            </button>
          </span>
        </div>
      )}
      {syncStatus === "unauthorized" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (keyInput.trim()) setSyncKey(keyInput);
            setKeyInput("");
          }}
          className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 flex flex-wrap items-center gap-2"
        >
          <label htmlFor="sync-key" className="flex-1 min-w-48">
            <strong>Sync is off.</strong> Enter your sync key to back up to the
            server. Changes are kept in this browser meanwhile.
          </label>
          <input
            id="sync-key"
            type="password"
            autoComplete="off"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-100"
          />
          <button
            type="submit"
            className="px-3 py-1 rounded-lg bg-amber-400 text-zinc-900 font-semibold hover:bg-amber-300"
          >
            Save key
          </button>
        </form>
      )}
      {syncStatus === "offline" && (
        <div
          role="status"
          className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-sm text-zinc-300"
        >
          Can&apos;t reach the sync server. Changes are saved in this browser
          and will sync when it&apos;s back.{" "}
          <button
            onClick={retrySync}
            className="text-amber-400 font-semibold hover:underline"
          >
            Retry
          </button>
        </div>
      )}
      {saveFailed && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <strong>Your changes could not be saved</strong> — browser storage is
          full or disabled. Export a backup now so you don&apos;t lose data.{" "}
          <button
            onClick={exportData}
            className="underline font-semibold hover:text-rose-100"
          >
            Export backup
          </button>
        </div>
      )}
      {backupDue && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-sm text-zinc-300 flex items-start gap-3">
          <p className="flex-1">
            Keep an offline copy of your data.{" "}
            {daysSinceBackup === null
              ? "You haven't exported a backup yet."
              : `Last backup was ${daysSinceBackup} days ago.`}{" "}
            <button
              onClick={exportData}
              className="text-amber-400 font-semibold hover:underline"
            >
              Export backup
            </button>
          </p>
          <button
            onClick={() => setBackupDismissed(true)}
            aria-label="Dismiss backup reminder"
            className="p-0.5 rounded text-zinc-500 hover:text-zinc-200"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

export default StatusBanners;
