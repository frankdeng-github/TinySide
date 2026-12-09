import { beforeEach, describe, expect, it } from 'vitest';
import {
  addApiHistory,
  clearAllDrafts,
  clearApiHistory,
  consumeHandoff,
  createHandoff,
  db,
  gcHandoffs,
  listApiHistory,
  loadDraft,
  MAX_DRAFT_BYTES,
  saveDraft,
} from '../db';

describe('Dexie storage (handoffs & drafts)', () => {
  beforeEach(async () => {
    await db.handoffs.clear();
    await db.drafts.clear();
    await db.apiHistory.clear();
  });

  it('creates and consumes handoff token once', async () => {
    const token = await createHandoff('json-format', '{"a":1}');
    const first = await consumeHandoff(token);
    expect(first?.payload).toBe('{"a":1}');
    const second = await consumeHandoff(token);
    expect(second).toBeNull();
  });

  it('garbage-collects expired handoffs', async () => {
    const token = await createHandoff('json-format', 'old');
    await db.handoffs.update(token, { createdAt: Date.now() - 10_000 });
    const deleted = await gcHandoffs(5_000);
    expect(deleted).toBe(1);
    expect(await consumeHandoff(token)).toBeNull();
  });

  it('skips persisting drafts larger than 2 MB', async () => {
    const huge = 'x'.repeat(MAX_DRAFT_BYTES + 10);
    const res = await saveDraft('json-format', huge);
    expect(res).toEqual({ persisted: false, reason: 'too-large' });
    expect(await loadDraft('json-format')).toBeNull();
  });

  it('saves, loads, and clears normal drafts', async () => {
    const res = await saveDraft('datetime-calc', '1786543219876');
    expect(res).toEqual({ persisted: true });
    expect((await loadDraft('datetime-calc'))?.content).toBe('1786543219876');
    await clearAllDrafts();
    expect(await loadDraft('datetime-calc')).toBeNull();
  });

  it('adds, lists, and clears apiHistory', async () => {
    await addApiHistory({ protocol: 'http', method: 'GET', url: 'https://example.com/api', status: 200, elapsedMs: 42 });
    const list = await listApiHistory();
    expect(list.length).toBe(1);
    expect(list[0]?.url).toBe('https://example.com/api');
    await clearApiHistory();
    expect((await listApiHistory()).length).toBe(0);
  });
});
