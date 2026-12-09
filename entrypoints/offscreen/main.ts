import { onMessage } from '@/src/core/messaging/protocol';

onMessage('pingOffscreen', () => {
  return { ok: true, ts: Date.now() };
});
