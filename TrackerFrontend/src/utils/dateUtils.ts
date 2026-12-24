import type { Cycle } from '../types';

const CYCLE_LENGTH = 28; // 4 weeks exactly
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

const pad = (n: number): string => String(n).padStart(2, '0');

export const parseDate = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const formatDate = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const addDays = (d: Date, n: number): Date => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

export const isWeekend = (s: string): boolean => {
  const day = parseDate(s).getDay();
  return day === 0 || day === 6;
};

export const todayStr = (): string => formatDate(new Date());

export const formatDisplayShort = (s: string): string => {
  const d = parseDate(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const formatDayLabel = (s: string): string => {
  const d = parseDate(s);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const getMonthYearLabel = (s: string): string => {
  const d = parseDate(s);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const getMonthShort = (s: string): string => MONTHS[parseDate(s).getMonth()];

// ── Cycle generation ──────────────────────────────────────
// Cycles aligned to the anchor, covering ~2 years before and after both the
// anchor and today (so the app keeps working however far today drifts).
const WINDOW_CYCLES = Math.ceil((2 * 365) / CYCLE_LENGTH);
const DAY_MS = 86_400_000;

export const generateCycles = (anchorDate: string, today: string = todayStr()): Cycle[] => {
  const anchor = parseDate(anchorDate);
  // Math.round absorbs DST hour shifts between local midnights
  const daysToToday = Math.round((parseDate(today).getTime() - anchor.getTime()) / DAY_MS);
  const todayIdx = Math.floor(daysToToday / CYCLE_LENGTH);
  const first = Math.min(0, todayIdx) - WINDOW_CYCLES;
  const last = Math.max(0, todayIdx) + WINDOW_CYCLES;

  const cycles: Cycle[] = [];
  for (let i = first; i <= last; i++) {
    const start = addDays(anchor, i * CYCLE_LENGTH);
    const s = formatDate(start);
    const e = formatDate(addDays(start, CYCLE_LENGTH - 1));
    cycles.push({
      id: s,
      startDate: s,
      endDate: e,
      label: `${formatDisplayShort(s)} to ${formatDisplayShort(e)}`,
    });
  }
  return cycles;
};

export const getCurrentCycle = (cycles: Cycle[], today: string = todayStr()): Cycle | undefined =>
  cycles.find(c => c.startDate <= today && c.endDate >= today);

/**
 * Leave year shown for a cycle: today's year if the cycle contains today, otherwise
 * the year most of the cycle falls in (a cycle can straddle 31 Dec).
 */
export const leaveYearOf = (cycle: Cycle, today: string = todayStr()): string => {
  if (cycle.startDate <= today && cycle.endDate >= today) return today.slice(0, 4);
  const start = parseDate(cycle.startDate);
  const days = Math.round((parseDate(cycle.endDate).getTime() - start.getTime()) / DAY_MS);
  return formatDate(addDays(start, Math.floor(days / 2))).slice(0, 4);
};

export const getDaysInCycle = (cycle: Cycle): string[] => {
  const days: string[] = [];
  let cur = parseDate(cycle.startDate);
  while (formatDate(cur) <= cycle.endDate) {
    days.push(formatDate(cur));
    cur = addDays(cur, 1);
  }
  return days;
};

// Calendar quarters (Q1 Jan–Mar … Q4 Oct–Dec) for a window around today
export const generateQuarters = (today: string = todayStr()): Cycle[] => {
  const thisYear = parseDate(today).getFullYear();
  const quarters: Cycle[] = [];
  for (let y = thisYear - 2; y <= thisYear + 2; y++) {
    for (let q = 0; q < 4; q++) {
      const s = formatDate(new Date(y, q * 3, 1));
      const e = formatDate(new Date(y, q * 3 + 3, 0));
      quarters.push({
        id: s,
        startDate: s,
        endDate: e,
        name: `Q${q + 1}-${String(y).slice(2)}`,
        label: `Q${q + 1}-${String(y).slice(2)} (${MONTHS[q * 3]} – ${MONTHS[q * 3 + 2]} ${y})`,
      });
    }
  }
  return quarters;
};

// Returns weeks as Mon-indexed rows; null = padding outside cycle
export const getCalendarWeeks = (cycle: Cycle): (string | null)[][] => {
  const days = getDaysInCycle(cycle);
  const startDow = (parseDate(cycle.startDate).getDay() + 6) % 7; // Mon=0

  const weeks: (string | null)[][] = [];
  let dayIdx = 0;
  let row: (string | null)[] = Array(startDow).fill(null);
  let col = startDow;

  while (dayIdx < days.length) {
    row.push(days[dayIdx++]);
    col++;
    if (col === 7) { weeks.push(row); row = []; col = 0; }
  }
  if (row.length) {
    while (row.length < 7) row.push(null);
    weeks.push(row);
  }
  return weeks;
};

export const getAvailableYears = (cycles: Cycle[]): number[] => {
  const s = new Set(cycles.map(c => parseDate(c.startDate).getFullYear()));
  return Array.from(s).sort((a, b) => a - b);
};

export const getCyclesForYear = (cycles: Cycle[], year: number): Cycle[] => {
  return cycles.filter(c => parseDate(c.startDate).getFullYear() === year);
};