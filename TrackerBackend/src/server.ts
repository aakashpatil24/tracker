import mongoose from 'mongoose';
import { createApp } from './app.js';
import { mongoStore } from './store.js';

try {
  process.loadEnvFile(); // local .env; on Render the real environment is used
} catch {
  /* no .env file */
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const production = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT ?? 4000);
const uri = process.env.MONGODB_URI;
const apiToken = process.env.API_TOKEN || undefined;
const origins = (process.env.CORS_ORIGINS ?? (production ? '' : 'http://localhost:5173,http://localhost:4173'))
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (!uri) fail('MONGODB_URI is not set (see .env.example)');
if (production && (!apiToken || apiToken.length < 24))
  fail('API_TOKEN must be set (24+ characters) in production');
if (production && !origins.length) fail('CORS_ORIGINS must be set in production');
if (!apiToken) console.warn('API_TOKEN is not set: the API is unauthenticated (dev only)');

mongoose.connection.on('error', (e) => console.error('MongoDB error:', e));
mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });

const server = createApp({ store: mongoStore, allowedOrigins: origins, apiToken, production }).listen(
  port,
  () => console.log(`Tracker API listening on port ${port}`),
);

// Render sends SIGTERM on deploy/restart: finish in-flight requests, then close Mongo
const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(() => {
    void mongoose.disconnect().finally(() => process.exit(0));
  });
};
process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
