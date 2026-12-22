export type AppMode = 'cycle' | 'quarter';

export type DayStatus = 'wfo' | 'wfh' | 'sick' | 'annual' | 'none';

export type Region = 'west' | 'east' | 'north' | 'south' | 'south_chennai';

export const REGION_LABELS: Record<Region, string> = {
  west: 'West (Mumbai, Pune, Ahmedabad, Goa)',
  east: 'East (Kolkata, Patna, Guwahati, Bhubaneswar)',
  north: 'North (Delhi, Jaipur)',
  south: 'South (Hyderabad, Bangalore & Others)',
  south_chennai: 'South Chennai',
};

export type DayHalf = 'first' | 'second';

export type WorkMode = 'wfo' | 'wfh';

export interface DayEntry {
  date: string; // YYYY-MM-DD
  status: DayStatus;
  /** Only for sick / annual leave: a half-day (counts as 0.5). Absent = full day. */
  half?: DayHalf;
  /** Only with a half-day leave: where the other half was worked (counts as 0.5). */
  otherHalf?: WorkMode;
  note?: string;
}

export interface PublicHoliday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  regions: Region[];
  isCustom?: boolean;
}

export interface Cycle {
  id: string;
  startDate: string;
  endDate: string;
  label: string;
  name?: string; // short name, e.g. "Q3-26" or "Jul"
}

export interface AppData {
  schemaVersion?: number; // see SCHEMA_VERSION in utils/storage
  entries: Record<string, DayEntry>;
  customHolidays: PublicHoliday[];
  deletedHolidayIds: string[];
  selectedRegion: Region;
  cycleAnchorDate: string; // YYYY-MM-DD  →  default: 2026-07-20
  annualCarryForwardSeed: Record<string, number>;
  expectedOverride?: Record<string, number>; // quarter mode: manual expected office days per quarter id
  lastModified: string;
}