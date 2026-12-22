import { createHash, timingSafeEqual } from 'node:crypto';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { Store } from './store.js';
import { modeSchema, putBodySchema } from './validation.js';

export interface AppOptions {
  store: Store;
  allowedOrigins: string[];
  /** Shared secret expected as `Authorization: Bearer <token>`. Auth is off when unset (dev only). */
  apiToken?: string;
  production?: boolean;
}

const sha256 = (s: string) => createHash('sha256').update(s).digest();
// Hashing first gives equal-length buffers, so the comparison is constant-time
const tokenMatches = (given: string, expected: string) =>
  timingSafeEqual(sha256(given), sha256(expected));

export const createApp = ({ store, allowedOrigins, apiToken, production = false }: AppOptions) => {
  const app = express();
  if (production) app.set('trust proxy', 1); // Render's proxy sets X-Forwarded-For (used by the rate limiter)
  app.use(helmet());

  if (!production) {
    // Chrome asks before a public site may call localhost; allow it for our origins in dev
    app.use((req, res, next) => {
      const origin = req.headers.origin;
      if (
        origin &&
        allowedOrigins.includes(origin) &&
        req.headers['access-control-request-private-network'] === 'true'
      )
        res.setHeader('Access-Control-Allow-Private-Network', 'true');
      next();
    });
  }
  app.use(
    cors({
      origin: allowedOrigins,
      methods: ['GET', 'PUT'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );

  app.get('/api/health', (_req, res) => {
    const ok = store.ready();
    res.status(ok ? 200 : 503).json({ ok });
  });

  const api = express.Router();
  api.use(rateLimit({ windowMs: 15 * 60_000, limit: 600, standardHeaders: 'draft-8', legacyHeaders: false }));
  api.use((req, res, next) => {
    if (!apiToken) return next();
    const [scheme, token] = (req.get('authorization') ?? '').split(' ');
    if (scheme === 'Bearer' && token && tokenMatches(token, apiToken)) return next();
    res.status(401).json({ error: 'Unauthorized' });
  });
  api.use(express.json({ limit: '6mb' })); // parse bodies only after auth

  // Returns { data, version } for a mode, or 404 if nothing was saved yet
  api.get('/:mode', async (req, res) => {
    const mode = modeSchema.safeParse(req.params.mode);
    if (!mode.success) {
      res.status(400).json({ error: 'Invalid mode' });
      return;
    }
    const doc = await store.get(mode.data);
    if (!doc) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json(doc);
  });

  // Saves { data, version } if `version` is still current; 409 with the server copy otherwise
  api.put('/:mode', async (req, res) => {
    const mode = modeSchema.safeParse(req.params.mode);
    if (!mode.success) {
      res.status(400).json({ error: 'Invalid mode' });
      return;
    }
    const body = putBodySchema.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: 'Invalid data', details: body.error.issues });
      return;
    }
    const saved = await store.put(mode.data, body.data.data, body.data.version);
    if (saved) {
      res.json(saved);
      return;
    }
    res.status(409).json({ error: 'Version conflict', current: await store.get(mode.data) });
  });

  app.use('/api/data', api);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    // Body-parser errors (malformed JSON, payload too large) carry a 4xx status
    const status = (err as { status?: number }).status;
    if (status && status >= 400 && status < 500) {
      res.status(status).json({ error: 'Bad request' });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
};
