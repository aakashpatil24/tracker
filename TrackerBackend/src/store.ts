import mongoose, { Schema, model } from 'mongoose';
import type { AppData, Mode } from './validation.js';

export interface StoredData {
  data: AppData;
  /** Incremented on every write; clients send the version they last saw (optimistic locking). */
  version: number;
}

export interface Store {
  get(mode: Mode): Promise<StoredData | null>;
  /** Writes only if the stored version equals `expected` (0 = nothing stored yet); null on conflict. */
  put(mode: Mode, data: AppData, expected: number): Promise<StoredData | null>;
  ready(): boolean;
}

/** One document per app mode ('cycle' | 'quarter'); `data` holds the frontend AppData. */
const TrackerData = model(
  'TrackerData',
  new Schema(
    {
      mode: { type: String, enum: ['cycle', 'quarter'], required: true, unique: true },
      data: { type: Schema.Types.Mixed, required: true },
      // No default: a default would be applied with $setOnInsert and clash with $inc on upsert
      version: { type: Number },
    },
    { minimize: false, timestamps: true },
  ),
);

const isDuplicateKey = (e: unknown) => (e as { code?: number }).code === 11000;

export const mongoStore: Store = {
  async get(mode) {
    const doc = await TrackerData.findOne({ mode }).lean();
    return doc ? { data: doc.data as AppData, version: doc.version ?? 0 } : null;
  },

  async put(mode, data, expected) {
    // Documents written before versioning existed have no `version` field: treat them as 0
    const filter =
      expected === 0
        ? { mode, $or: [{ version: 0 }, { version: { $exists: false } }] }
        : { mode, version: expected };
    try {
      const doc = await TrackerData.findOneAndUpdate(
        filter,
        { $set: { data }, $inc: { version: 1 } },
        { upsert: expected === 0, returnDocument: 'after', lean: true },
      );
      return doc ? { data: doc.data as AppData, version: doc.version ?? 0 } : null;
    } catch (e) {
      // Upsert raced with / found an existing newer document → version conflict
      if (isDuplicateKey(e)) return null;
      throw e;
    }
  },

  ready: () => mongoose.connection.readyState === mongoose.ConnectionStates.connected,
};
