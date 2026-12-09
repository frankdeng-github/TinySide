import Dexie, { type Table } from 'dexie';

export interface DraftRecord {
  toolId: string;
  content: string;
  meta?: Record<string, unknown>;
  updatedAt: number;
}

export interface HandoffRecord {
  token: string;
  toolId: string;
  payload: string;
  createdAt: number;
}

export interface ApiHistoryRecord {
  id?: number;
  protocol: 'http' | 'ws';
  method: string;
  url: string;
  headers?: Array<{ key: string; value: string; enabled: boolean }>;
  body?: string;
  status?: number;
  elapsedMs?: number;
  createdAt: number;
}

export interface NoteRecord {
  id: string;
  title: string;
  folder: string;
  content: string;
  updatedAt: number;
}

export interface UserscriptRecord {
  id: string;
  name: string;
  matches: string[];
  enabled: boolean;
  code: string;
  runAt: 'document_start' | 'document_end' | 'document_idle';
  updatedAt: number;
}

export const MAX_DRAFT_BYTES = 2 * 1024 * 1024; // 2 MB
export const DEFAULT_HANDOFF_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

class TinySideDB extends Dexie {
  drafts!: Table<DraftRecord, string>;
  handoffs!: Table<HandoffRecord, string>;
  apiHistory!: Table<ApiHistoryRecord, number>;
  notes!: Table<NoteRecord, string>;
  userscripts!: Table<UserscriptRecord, string>;

  constructor() {
    super('tinyside');
    this.version(1).stores({
      drafts: '&toolId, updatedAt',
      handoffs: '&token, createdAt',
    });
    this.version(2).stores({
      drafts: '&toolId, updatedAt',
      handoffs: '&token, createdAt',
      apiHistory: '++id, createdAt, protocol',
    });
    this.version(3).stores({
      drafts: '&toolId, updatedAt',
      handoffs: '&token, createdAt',
      apiHistory: '++id, createdAt, protocol',
      notes: '&id, folder, updatedAt',
      userscripts: '&id, updatedAt',
    });
  }
}

export const db = new TinySideDB();

export async function createHandoff(toolId: string, payload: string): Promise<string> {
  const token = crypto.randomUUID();
  await db.handoffs.put({
    token,
    toolId,
    payload,
    createdAt: Date.now(),
  });
  return token;
}

export async function consumeHandoff(token: string): Promise<HandoffRecord | null> {
  return db.transaction('rw', db.handoffs, async () => {
    const record = await db.handoffs.get(token);
    if (!record) return null;
    await db.handoffs.delete(token);
    return record;
  });
}

export async function gcHandoffs(maxAgeMs = DEFAULT_HANDOFF_TTL_MS): Promise<number> {
  const cutoff = Date.now() - maxAgeMs;
  return db.handoffs.where('createdAt').below(cutoff).delete();
}

export async function saveDraft(
  toolId: string,
  content: string,
  meta?: Record<string, unknown>,
): Promise<{ persisted: true } | { persisted: false; reason: 'too-large' }> {
  const byteLength = new TextEncoder().encode(content).byteLength;
  if (byteLength > MAX_DRAFT_BYTES) {
    return { persisted: false, reason: 'too-large' };
  }
  await db.drafts.put({
    toolId,
    content,
    meta,
    updatedAt: Date.now(),
  });
  return { persisted: true };
}

export async function loadDraft(toolId: string): Promise<DraftRecord | null> {
  return (await db.drafts.get(toolId)) ?? null;
}

export async function clearDraft(toolId: string): Promise<void> {
  await db.drafts.delete(toolId);
}

export async function clearAllDrafts(): Promise<void> {
  await db.drafts.clear();
}

export async function addApiHistory(
  record: Omit<ApiHistoryRecord, 'id' | 'createdAt'>,
): Promise<number> {
  const id = await db.apiHistory.add({
    ...record,
    createdAt: Date.now(),
  });
  const total = await db.apiHistory.count();
  if (total > 100) {
    const oldest = await db.apiHistory.orderBy('createdAt').limit(total - 100).primaryKeys();
    await db.apiHistory.bulkDelete(oldest);
  }
  return id;
}

export async function listApiHistory(limit = 50): Promise<ApiHistoryRecord[]> {
  return db.apiHistory.orderBy('createdAt').reverse().limit(limit).toArray();
}

export async function clearApiHistory(): Promise<void> {
  await db.apiHistory.clear();
}

export async function listNotes(): Promise<NoteRecord[]> {
  return db.notes.orderBy('updatedAt').reverse().toArray();
}

export async function saveNote(note: Omit<NoteRecord, 'updatedAt'>): Promise<void> {
  await db.notes.put({ ...note, updatedAt: Date.now() });
}

export async function deleteNote(id: string): Promise<void> {
  await db.notes.delete(id);
}

export async function listUserscripts(): Promise<UserscriptRecord[]> {
  return db.userscripts.orderBy('updatedAt').reverse().toArray();
}

export async function saveUserscript(script: Omit<UserscriptRecord, 'updatedAt'>): Promise<void> {
  await db.userscripts.put({ ...script, updatedAt: Date.now() });
}

export async function deleteUserscript(id: string): Promise<void> {
  await db.userscripts.delete(id);
}
