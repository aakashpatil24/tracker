import { z } from 'zod';

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const region = z.enum(['west', 'east', 'north', 'south', 'south_chennai']);

export const modeSchema = z.enum(['cycle', 'quarter']);

const entry = z.object({
  date: dateStr,
  status: z.enum(['wfo', 'wfh', 'sick', 'annual', 'none']),
  half: z.enum(['first', 'second']).optional(),
  otherHalf: z.enum(['wfo', 'wfh']).optional(),
  note: z.string().max(10_000).optional(),
});

const holiday = z.object({
  id: z.string().max(100),
  date: dateStr,
  name: z.string().min(1).max(200),
  regions: z.array(region).min(1),
  isCustom: z.boolean().optional(),
});

const counts = z.record(z.string(), z.number().finite().nonnegative());

export const appDataSchema = z.object({
  schemaVersion: z.number().int().optional(),
  entries: z
    .record(dateStr, entry)
    .refine((e) => Object.keys(e).length <= 20_000, 'too many entries'),
  customHolidays: z.array(holiday).max(2000),
  deletedHolidayIds: z.array(z.string().max(100)).max(5000),
  selectedRegion: region,
  cycleAnchorDate: dateStr,
  annualCarryForwardSeed: counts,
  expectedOverride: counts.optional(),
  lastModified: z.string(),
});

export const putBodySchema = z.object({
  data: appDataSchema,
  /** Version the client last saw (0 = nothing stored yet). */
  version: z.number().int().nonnegative(),
});

export type AppData = z.infer<typeof appDataSchema>;
export type Mode = z.infer<typeof modeSchema>;
