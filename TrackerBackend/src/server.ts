import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 4000);
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is not set (see .env.example)');
  process.exit(1);
}
const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

await mongoose.connect(uri);
createApp(origins).listen(port, () => {
  console.log(`Tracker API listening on http://localhost:${port}`);
});
