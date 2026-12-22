import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { Store, StoredData } from './store.js';
import type { AppData, Mode } from './validation.js';

const TOKEN = 'test-token-0123456789abcdef';
const ORIGIN = 'https://app.example.com';

const sample = (): AppData => ({
  schemaVersion: 1,
  entries: { '2026-01-05': { date: '2026-01-05', status: 'wfo' } },
  customHolidays: [],
  deletedHolidayIds: [],
  selectedRegion: 'south',
  cycleAnchorDate: '2026-07-20',
  annualCarryForwardSeed: {},
  expectedOverride: {},
  lastModified: '2026-01-05T10:00:00.000Z',
});

const memoryStore = (): Store => {
  const docs = new Map<Mode, StoredData>();
  return {
    get: async (mode) => docs.get(mode) ?? null,
    put: async (mode, data, expected) => {
      if ((docs.get(mode)?.version ?? 0) !== expected) return null;
      const doc = { data, version: expected + 1 };
      docs.set(mode, doc);
      return doc;
    },
    ready: () => true,
  };
};

describe('API', () => {
  let app: ReturnType<typeof createApp>;
  const auth = { Authorization: `Bearer ${TOKEN}` };

  beforeEach(() => {
    app = createApp({ store: memoryStore(), allowedOrigins: [ORIGIN], apiToken: TOKEN, production: true });
  });

  it('health check needs no token', async () => {
    await request(app).get('/api/health').expect(200, { ok: true });
  });

  it('rejects missing or wrong tokens', async () => {
    await request(app).get('/api/data/cycle').expect(401);
    await request(app).get('/api/data/cycle').set('Authorization', 'Bearer nope').expect(401);
    await request(app).put('/api/data/cycle').send({ data: sample(), version: 0 }).expect(401);
  });

  it('returns 404 before the first save, then round-trips data with a version', async () => {
    await request(app).get('/api/data/cycle').set(auth).expect(404);
    const put = await request(app).put('/api/data/cycle').set(auth).send({ data: sample(), version: 0 }).expect(200);
    expect(put.body.version).toBe(1);
    const get = await request(app).get('/api/data/cycle').set(auth).expect(200);
    expect(get.body).toEqual({ data: sample(), version: 1 });
  });

  it('rejects stale writes with 409 and the current copy', async () => {
    await request(app).put('/api/data/cycle').set(auth).send({ data: sample(), version: 0 }).expect(200);
    const res = await request(app).put('/api/data/cycle').set(auth).send({ data: sample(), version: 0 }).expect(409);
    expect(res.body.current.version).toBe(1);
  });

  it('validates mode and body', async () => {
    await request(app).get('/api/data/other').set(auth).expect(400);
    await request(app).put('/api/data/cycle').set(auth).send({ data: { entries: 1 }, version: 0 }).expect(400);
    await request(app)
      .put('/api/data/cycle')
      .set(auth)
      .set('Content-Type', 'application/json')
      .send('{bad json')
      .expect(400);
  });

  it('allows CORS only for configured origins', async () => {
    const ok = await request(app).options('/api/data/cycle').set('Origin', ORIGIN).set('Access-Control-Request-Method', 'PUT');
    expect(ok.headers['access-control-allow-origin']).toBe(ORIGIN);
    const bad = await request(app).options('/api/data/cycle').set('Origin', 'https://evil.example').set('Access-Control-Request-Method', 'PUT');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('does not send the private-network header in production', async () => {
    const res = await request(app)
      .options('/api/data/cycle')
      .set('Origin', ORIGIN)
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Private-Network', 'true');
    expect(res.headers['access-control-allow-private-network']).toBeUndefined();
  });

  it('sets security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
