import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { TrackerData } from './models/TrackerData.js';
import { appDataSchema, modeSchema } from './validation.js';

export const createApp = (allowedOrigins: string[]) => {
  const app = express();
  // Chrome asks before a public site (Vercel) may call localhost; allow it for our origins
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
  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Returns the stored AppData for a mode, or 404 if nothing was saved yet
  app.get('/api/data/:mode', async (req, res, next) => {
    try {
      const mode = modeSchema.safeParse(req.params.mode);
      if (!mode.success) return res.status(400).json({ error: 'Invalid mode' });
      const doc = await TrackerData.findOne({ mode: mode.data }).lean();
      if (!doc) return res.status(404).json({ error: 'Not found' });
      res.json(doc.data);
    } catch (e) {
      next(e);
    }
  });

  // Upserts the AppData for a mode; the server sets lastModified
  app.put('/api/data/:mode', async (req, res, next) => {
    try {
      const mode = modeSchema.safeParse(req.params.mode);
      if (!mode.success) return res.status(400).json({ error: 'Invalid mode' });
      const body = appDataSchema.safeParse(req.body);
      if (!body.success)
        return res.status(400).json({ error: 'Invalid data', details: body.error.issues });
      const lastModified = new Date().toISOString();
      const data = { ...body.data, lastModified };
      await TrackerData.findOneAndUpdate(
        { mode: mode.data },
        { $set: { data, lastModified } },
        { upsert: true },
      );
      res.json(data);
    } catch (e) {
      next(e);
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
};
