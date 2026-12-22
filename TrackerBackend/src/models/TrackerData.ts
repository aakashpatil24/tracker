import { Schema, model } from 'mongoose';

/** One document per app mode ('cycle' | 'quarter'); `data` holds the frontend AppData. */
const trackerDataSchema = new Schema(
  {
    mode: { type: String, enum: ['cycle', 'quarter'], required: true, unique: true },
    data: { type: Schema.Types.Mixed, required: true },
    lastModified: { type: String, required: true },
  },
  { minimize: false, timestamps: true },
);

export const TrackerData = model('TrackerData', trackerDataSchema);
