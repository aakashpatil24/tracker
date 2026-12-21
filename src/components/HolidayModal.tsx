import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "./Icons";
import { useAttendance } from "../context/attendanceCore";
import { useDialog } from "../hooks/useDialog";
import { type PublicHoliday, type Region, REGION_LABELS } from "../types";
import { isDate } from "../utils/storage";

const MIN_DATE = "2000-01-01";
const MAX_DATE = "2100-12-31";

interface Props {
  holiday?: PublicHoliday;
  onClose: () => void;
}

const ALL_REGIONS: Region[] = [
  "west",
  "east",
  "north",
  "south",
  "south_chennai",
];

const HolidayModal = ({ holiday, onClose }: Props) => {
  const { addHoliday, updateHoliday } = useAttendance();
  const [name, setName] = useState(holiday?.name ?? "");
  const [date, setDate] = useState(holiday?.date ?? "");
  const [regions, setRegions] = useState<Region[]>(
    holiday?.regions ?? [...ALL_REGIONS],
  );
  const [error, setError] = useState("");

  const allSel = regions.length === ALL_REGIONS.length;
  const toggleRegion = (r: Region) =>
    setRegions((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]));

  const { ref, onKeyDown } = useDialog<HTMLDivElement>(onClose);
  const nameId = useId();
  const dateId = useId();
  const errorId = useId();

  const handleSave = () => {
    if (!name.trim()) return setError("Holiday name is required");
    if (!date) return setError("Date is required");
    if (!isDate(date) || date < MIN_DATE || date > MAX_DATE)
      return setError("Enter a valid date");
    if (!regions.length) return setError("Select at least one region");

    if (holiday)
      updateHoliday({ ...holiday, name: name.trim(), date, regions });
    else addHoliday({ name: name.trim(), date, regions, isCustom: true });
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={holiday ? "Edit Holiday" : "Add Holiday"}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl w-full max-w-md animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800">
          <h3 className="font-semibold text-zinc-100 text-base">
            {holiday ? "Edit Holiday" : "Add Holiday"}
          </h3>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-200"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {error && (
            <div
              id={errorId}
              role="alert"
              className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 px-3 py-2 rounded-lg"
            >
              {error}
            </div>
          )}

          {/* Name */}
          <div>
            <label
              htmlFor={nameId}
              className="block text-sm font-medium text-zinc-300 mb-1.5"
            >
              Holiday Name *
            </label>
            <input
              id={nameId}
              data-autofocus
              type="text"
              required
              maxLength={80}
              aria-describedby={error ? errorId : undefined}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              placeholder="e.g. Diwali, Christmas, Team Day"
              className="w-full bg-zinc-800 border border-zinc-700 text-zinc-100 placeholder:text-zinc-600 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
          </div>

          {/* Date */}
          <div>
            <label
              htmlFor={dateId}
              className="block text-sm font-medium text-zinc-300 mb-1.5"
            >
              Date *
            </label>
            <input
              id={dateId}
              type="date"
              required
              min={MIN_DATE}
              max={MAX_DATE}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setError("");
              }}
              className="w-full bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
          </div>

          {/* Regions */}
          <fieldset>
            <legend className="block text-sm font-medium text-zinc-300 mb-2">
              Applicable Regions *
            </legend>
            <div className="space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allSel}
                  onChange={(e) =>
                    setRegions(e.target.checked ? [...ALL_REGIONS] : [])
                  }
                  className="w-4 h-4 rounded accent-amber-400"
                />
                <span className="text-sm font-medium text-zinc-200">
                  All Regions
                </span>
              </label>
              <div className="ml-6 space-y-2">
                {ALL_REGIONS.map((r) => (
                  <label
                    key={r}
                    className="flex items-center gap-2.5 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={regions.includes(r)}
                      onChange={() => toggleRegion(r)}
                      className="w-4 h-4 rounded accent-amber-400"
                    />
                    <span className="text-sm text-zinc-400">
                      {REGION_LABELS[r]}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </fieldset>
        </div>

        {/* Footer */}
        <div className="flex gap-2 p-4 border-t border-zinc-800">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 border border-zinc-700 rounded-xl text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex-1 py-2.5 bg-amber-400 hover:bg-amber-300 text-zinc-900 rounded-xl text-sm font-semibold transition-colors"
          >
            {holiday ? "Update Holiday" : "Add Holiday"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default HolidayModal;
