import { useState } from "react";
import { createPortal } from "react-dom";
import { X, Building, Home, Thermometer, Palm, Umbrella } from "./Icons";
import {
  useAttendance,
  SICK_LEAVE_QUOTA,
  ANNUAL_LEAVE_QUOTA,
} from "../context/attendanceCore";
import { useDialog } from "../hooks/useDialog";
import type { DayHalf, DayStatus, WorkMode } from "../types";
import { formatDayLabel, isWeekend } from "../utils/dateUtils";
import NoteEditor from "./NoteEditor";
import type { ReactNode } from "react";

interface Props {
  dateStr: string;
  onClose: () => void;
}

const OPTIONS: {
  value: DayStatus;
  icon: ReactNode;
  label: string;
  desc: string;
  selected: string;
  iconWrap: string;
  weekend?: boolean; // available on weekends
  weekday?: boolean; // available on weekdays
  weekendLabel?: string;
  weekendDesc?: string;
}[] = [
  {
    value: "wfo",
    icon: <Building size={18} />,
    label: "Work from Office",
    desc: "Attended office today",
    selected: "ring-emerald-400/60 bg-emerald-500/10",
    iconWrap: "bg-emerald-500/10 text-emerald-400",
    weekend: true,
    weekday: true,
    weekendLabel: "OT · Office",
    weekendDesc: "Overtime worked from office",
  },
  {
    value: "wfh",
    icon: <Home size={18} />,
    label: "Work from Home",
    desc: "Worked remotely",
    selected: "ring-sky-400/60 bg-sky-500/10",
    iconWrap: "bg-sky-500/10 text-sky-400",
    weekend: true,
    weekday: true,
    weekendLabel: "OT · Home",
    weekendDesc: "Overtime worked from home",
  },
  {
    value: "sick",
    icon: <Thermometer size={18} />,
    label: "Sick Leave",
    desc: "On medical / sick leave",
    selected: "ring-amber-400/60 bg-amber-500/10",
    iconWrap: "bg-amber-500/10 text-amber-400",
    weekday: true,
  },
  {
    value: "annual",
    icon: <Palm size={18} />,
    label: "Annual Leave",
    desc: "Planned / approved leave",
    selected: "ring-purple-400/60 bg-purple-500/10",
    iconWrap: "bg-purple-500/10 text-purple-400",
    weekday: true,
  },
  {
    value: "none",
    icon: <X size={18} />,
    label: "Clear Entry",
    desc: "Remove status for this day",
    selected: "ring-zinc-500/60 bg-zinc-800",
    iconWrap: "bg-zinc-800 text-zinc-400",
    weekend: true,
    weekday: true,
  },
];

const DURATIONS: { value: DayHalf | undefined; label: string }[] = [
  { value: undefined, label: "Full day" },
  { value: "first", label: "1st half" },
  { value: "second", label: "2nd half" },
];

const OTHER_HALF: { value: WorkMode | undefined; label: string; on: string }[] =
  [
    {
      value: undefined,
      label: "Not set",
      on: "border-zinc-500/60 bg-zinc-800 text-zinc-200",
    },
    {
      value: "wfo",
      label: "WFO",
      on: "border-emerald-400/60 bg-emerald-500/15 text-emerald-300",
    },
    {
      value: "wfh",
      label: "WFH",
      on: "border-sky-400/60 bg-sky-500/15 text-sky-300",
    },
  ];

const DayModal = ({ dateStr, onClose }: Props) => {
  const {
    data,
    setDayEntry,
    clearDayEntry,
    getEffectiveHolidays,
    getLeaveSummary,
  } = useAttendance();
  const existing = data.entries[dateStr];
  const holiday = getEffectiveHolidays().find((h) => h.date === dateStr);
  const weekend = isWeekend(dateStr);

  const [selected, setSelected] = useState<DayStatus>(
    existing?.status ?? "none",
  );
  const [note, setNote] = useState(existing?.note ?? "");
  const [half, setHalf] = useState<DayHalf | undefined>(existing?.half);
  const [otherHalf, setOtherHalf] = useState<WorkMode | undefined>(
    existing?.otherHalf,
  );
  const { ref, onKeyDown } = useDialog<HTMLDivElement>(onClose);

  // Leave cap: usage in this calendar year (excluding this day's current
  // entry) plus the new entry must not exceed the yearly total.
  const isLeave = selected === "sick" || selected === "annual";
  const yearStats = getLeaveSummary().years[dateStr.slice(0, 4)];
  const ownWeight =
    existing && existing.status === selected ? (existing.half ? 0.5 : 1) : 0;
  const limit = isLeave
    ? selected === "sick"
      ? SICK_LEAVE_QUOTA
      : (yearStats?.totalAvailable ?? ANNUAL_LEAVE_QUOTA)
    : 0;
  const usedElsewhere = isLeave
    ? ((selected === "sick" ? yearStats?.sickUsed : yearStats?.annualUsed) ??
        0) - ownWeight
    : 0;
  const remaining = Math.max(0, limit - usedElsewhere);
  const fits = (w: number) => w <= remaining;
  const overLimit = isLeave && !fits(half ? 0.5 : 1);

  const handleSave = () => {
    if (overLimit) return;
    const trimmed = note.trim();
    if (selected === "none" && !trimmed) clearDayEntry(dateStr);
    // A note alone is a valid entry: status "none" is ignored by all stats
    else setDayEntry(dateStr, selected, trimmed || undefined, half, otherHalf);
    onClose();
  };

  // WFO / WFH: one click saves (keeping any note) and closes the modal.
  // Clear Entry only removes the status; the note stays until the user edits/empties it.
  const handleSelect = (value: DayStatus) => {
    if (value === "wfo" || value === "wfh") {
      setDayEntry(dateStr, value, note.trim() || undefined);
      onClose();
      return;
    }
    setSelected(value);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={formatDayLabel(dateStr)}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl w-full max-w-sm animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-zinc-800">
          <div>
            <p className="font-semibold text-zinc-100 text-base">
              {formatDayLabel(dateStr)}
            </p>
            {weekend && (
              <p className="text-xs text-zinc-400 font-medium mt-1">
                Weekend · log overtime or add a note
              </p>
            )}
            {holiday && (
              <p className="text-xs text-rose-400 font-medium mt-1 flex items-center gap-1">
                <Umbrella size={13} /> {holiday.name} · Public Holiday
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-200 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Status options */}
        <div className="p-4 space-y-2">
          {OPTIONS.filter((opt) => (weekend ? opt.weekend : opt.weekday)).map(
            (opt) => (
              <button
                key={opt.value}
                data-autofocus={selected === opt.value ? true : undefined}
                aria-pressed={selected === opt.value}
                onClick={() => handleSelect(opt.value)}
                className={[
                  "w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
                  selected === opt.value
                    ? `ring-2 ${opt.selected} border-transparent`
                    : "border-zinc-800 bg-zinc-900 hover:border-zinc-700 hover:bg-zinc-800/60",
                ].join(" ")}
              >
                <span className={`p-2 rounded-lg leading-none ${opt.iconWrap}`}>
                  {opt.icon}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-zinc-100">
                    {weekend && opt.weekendLabel ? opt.weekendLabel : opt.label}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {weekend && opt.weekendDesc ? opt.weekendDesc : opt.desc}
                  </p>
                </div>
                {selected === opt.value && (
                  <div className="w-5 h-5 rounded-full bg-amber-400 flex items-center justify-center shrink-0">
                    <div className="w-2 h-2 rounded-full bg-zinc-900" />
                  </div>
                )}
              </button>
            ),
          )}

          {/* Full / half-day choice for leave */}
          {(selected === "sick" || selected === "annual") && (
            <div
              role="group"
              aria-label="Leave duration"
              className="grid grid-cols-3 gap-1.5 pt-1"
            >
              {DURATIONS.map((d) => (
                <button
                  key={d.label}
                  aria-pressed={half === d.value}
                  disabled={!fits(d.value ? 0.5 : 1)}
                  onClick={() => setHalf(d.value)}
                  className={[
                    "py-2 rounded-lg border text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
                    half === d.value
                      ? selected === "sick"
                        ? "border-amber-400/60 bg-amber-500/15 text-amber-300"
                        : "border-purple-400/60 bg-purple-500/15 text-purple-300"
                      : "border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:bg-zinc-800/60",
                  ].join(" ")}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
          {/* Half-day leave: where the other half was worked */}
          {isLeave && half && (
            <div className="pt-1">
              <p className="text-[11px] font-medium text-zinc-400 mb-1.5">
                {half === "first" ? "2nd" : "1st"} half worked from
              </p>
              <div
                role="group"
                aria-label="Other half worked from"
                className="grid grid-cols-3 gap-1.5"
              >
                {OTHER_HALF.map((o) => (
                  <button
                    key={o.label}
                    aria-pressed={otherHalf === o.value}
                    onClick={() => setOtherHalf(o.value)}
                    className={[
                      "py-2 rounded-lg border text-xs font-medium transition-colors",
                      otherHalf === o.value
                        ? o.on
                        : "border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:bg-zinc-800/60",
                    ].join(" ")}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {isLeave && (
            <p
              role={overLimit ? "alert" : undefined}
              className={`text-[11px] ${overLimit ? "text-rose-400" : "text-zinc-500"}`}
            >
              {overLimit
                ? `No ${selected} leave left for ${dateStr.slice(0, 4)} (limit ${limit}).`
                : `${remaining} ${selected} leave day(s) left in ${dateStr.slice(0, 4)}.`}
            </p>
          )}

          {/* Optional note / work log */}
          <div className="pt-1">
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Work Log / Note{" "}
              <span className="font-normal text-zinc-600">(optional)</span>
            </label>
            <NoteEditor
              value={note}
              onChange={setNote}
              rows={4}
              ariaLabel="Work log / note"
              placeholder="Log what you worked on, meetings, tasks, or any note…"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-4 pb-4">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 border border-zinc-700 rounded-xl text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={overLimit}
            className="flex-1 py-2.5 bg-amber-400 hover:bg-amber-300 text-zinc-900 rounded-xl text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Save
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default DayModal;
