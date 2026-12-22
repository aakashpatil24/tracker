import { describe, expect, it } from 'vitest';
import { createDefaultData } from './storage';
import { decideSync, sameContent } from './sync';

const withWfo = (date: string) => {
  const d = createDefaultData();
  d.entries[date] = { date, status: 'wfo' };
  return d;
};

describe('sameContent', () => {
  it('ignores lastModified', () => {
    const a = { ...withWfo('2026-01-05'), lastModified: '2026-01-01T00:00:00Z' };
    const b = { ...withWfo('2026-01-05'), lastModified: '2027-01-01T00:00:00Z' };
    expect(sameContent(a, b)).toBe(true);
    expect(sameContent(a, withWfo('2026-01-06'))).toBe(false);
  });
});

describe('decideSync', () => {
  const local = withWfo('2026-01-05');
  const other = withWfo('2026-01-06');

  it('pushes when the server has nothing', () => {
    expect(decideSync(null, local, null, false, false)).toBe('push');
  });

  it('does nothing on a plain reload (same content, no local changes)', () => {
    expect(decideSync({ data: local, version: 3 }, local, { version: 3, dirty: false }, false, false)).toBe('in-sync');
  });

  it('ignores responses older than the last synced version', () => {
    expect(decideSync({ data: other, version: 2 }, local, { version: 3, dirty: false }, false, false)).toBe('ignore');
  });

  it('adopts the server copy when only the server changed', () => {
    expect(decideSync({ data: other, version: 4 }, local, { version: 3, dirty: false }, false, false)).toBe('adopt');
  });

  it('pushes when only this device changed', () => {
    expect(decideSync({ data: other, version: 3 }, local, { version: 3, dirty: true }, false, false)).toBe('push');
    expect(decideSync({ data: other, version: 3 }, local, { version: 3, dirty: false }, true, false)).toBe('push');
  });

  it('reports a conflict when both sides changed', () => {
    expect(decideSync({ data: other, version: 4 }, local, { version: 3, dirty: true }, false, false)).toBe('conflict');
  });

  it('first sync: a fresh browser adopts, a browser with existing data asks', () => {
    expect(decideSync({ data: other, version: 1 }, local, null, false, true)).toBe('adopt');
    expect(decideSync({ data: other, version: 1 }, local, null, false, false)).toBe('conflict');
  });
});
