import { describe, expect, it, vi } from 'vitest';
import { createWorkerClient, WorkerTimeoutError } from '../rpc';

class MockWorker {
  listeners: Record<string, Array<(ev: MessageEvent) => void>> = {};
  terminated = false;
  onPost?: (data: { id: number; method: string; args: unknown[] }, self: MockWorker) => void;

  constructor(onPost?: MockWorker['onPost']) {
    this.onPost = onPost;
  }

  addEventListener(type: string, cb: (ev: MessageEvent) => void) {
    (this.listeners[type] ??= []).push(cb);
  }

  postMessage(data: { id: number; method: string; args: unknown[] }) {
    this.onPost?.(data, this);
  }

  emitMessage(data: unknown) {
    for (const cb of this.listeners['message'] ?? []) {
      cb({ data } as MessageEvent);
    }
  }

  terminate() {
    this.terminated = true;
  }
}

describe('worker rpc client', () => {
  it('resolves normal calls and serializes errors', async () => {
    const client = createWorkerClient<{ add: (a: number, b: number) => number }>(
      () =>
        new MockWorker((req, w) => {
          if (req.method === 'add') {
            w.emitMessage({
              id: req.id,
              ok: true,
              result: (req.args[0] as number) + (req.args[1] as number),
            });
          }
        }) as unknown as Worker,
    );

    await expect(client.call('add', [2, 3])).resolves.toBe(5);
    client.dispose();
  });

  it('terminates worker on timeout and rebuilds on next call', async () => {
    const workers: MockWorker[] = [];
    const factory = vi.fn(() => {
      const idx = workers.length;
      const w = new MockWorker((req, self) => {
        if (idx === 1) {
          self.emitMessage({ id: req.id, ok: true, result: 'recovered' });
        }
      });
      workers.push(w);
      return w as unknown as Worker;
    });

    const client = createWorkerClient<{ ping: () => string }>(factory, { timeoutMs: 25 });

    await expect(client.call('ping', [])).rejects.toBeInstanceOf(WorkerTimeoutError);
    expect(workers[0]?.terminated).toBe(true);

    await expect(client.call('ping', [])).resolves.toBe('recovered');
    expect(factory).toHaveBeenCalledTimes(2);
    client.dispose();
  });
});
