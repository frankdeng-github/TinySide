export class WorkerTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Worker call timed out after ${timeoutMs}ms`);
    this.name = 'WorkerTimeoutError';
  }
}

export class WorkerAbortError extends Error {
  constructor() {
    super('Worker call aborted');
    this.name = 'WorkerAbortError';
  }
}

export interface RpcRequest {
  id: number;
  method: string;
  args: unknown[];
}

export interface RpcResponse {
  id: number;
  ok: boolean;
  result?: unknown;
  error?: {
    name: string;
    message: string;
    meta?: Record<string, unknown>;
  };
}

export interface WorkerClientOptions {
  timeoutMs?: number;
}

export function createWorkerClient<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Methods extends Record<string, (...args: any[]) => unknown>,
>(factory: () => Worker, options: WorkerClientOptions = {}) {
  const defaultTimeoutMs = options.timeoutMs ?? 10_000;
  let worker: Worker | null = null;
  let nextId = 1;

  interface PendingCall {
    resolve: (value: unknown) => void;
    reject: (reason: unknown) => void;
    timer: ReturnType<typeof setTimeout>;
  }

  const pending = new Map<number, PendingCall>();

  function resetWorker(reason: Error) {
    if (worker) {
      worker.terminate();
      worker = null;
    }
    for (const [, entry] of pending) {
      clearTimeout(entry.timer);
      entry.reject(reason);
    }
    pending.clear();
  }

  function ensureWorker(): Worker {
    if (worker) return worker;
    const instance = factory();
    instance.addEventListener('message', (event: MessageEvent<RpcResponse>) => {
      const data = event.data;
      const entry = pending.get(data.id);
      if (!entry) return;
      pending.delete(data.id);
      clearTimeout(entry.timer);
      if (data.ok) {
        entry.resolve(data.result);
      } else {
        const err = new Error(data.error?.message ?? 'Worker error');
        err.name = data.error?.name ?? 'WorkerError';
        entry.reject(err);
      }
    });
    instance.addEventListener('error', (event) => {
      resetWorker(new Error(event.message || 'Worker crashed'));
    });
    worker = instance;
    return instance;
  }

  async function call<K extends keyof Methods & string>(
    method: K,
    args: Parameters<Methods[K]>,
    callOptions?: { signal?: AbortSignal; timeoutMs?: number },
  ): Promise<Awaited<ReturnType<Methods[K]>>> {
    if (callOptions?.signal?.aborted) {
      throw new WorkerAbortError();
    }

    const id = nextId++;
    const timeoutMs = callOptions?.timeoutMs ?? defaultTimeoutMs;
    const activeWorker = ensureWorker();

    return new Promise<Awaited<ReturnType<Methods[K]>>>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        resetWorker(new WorkerTimeoutError(timeoutMs));
        reject(new WorkerTimeoutError(timeoutMs));
      }, timeoutMs);

      const onAbort = () => {
        pending.delete(id);
        clearTimeout(timer);
        resetWorker(new WorkerAbortError());
        reject(new WorkerAbortError());
      };

      callOptions?.signal?.addEventListener('abort', onAbort, { once: true });

      pending.set(id, {
        resolve: (value) => {
          callOptions?.signal?.removeEventListener('abort', onAbort);
          resolve(value as Awaited<ReturnType<Methods[K]>>);
        },
        reject: (err) => {
          callOptions?.signal?.removeEventListener('abort', onAbort);
          reject(err);
        },
        timer,
      });

      const payload: RpcRequest = { id, method, args };
      activeWorker.postMessage(payload);
    });
  }

  function dispose() {
    resetWorker(new Error('Worker disposed'));
  }

  return { call, dispose };
}

export function exposeWorkerMethods(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  methods: Record<string, (...args: any[]) => unknown>,
) {
  self.addEventListener('message', async (event: MessageEvent<RpcRequest>) => {
    const { id, method, args } = event.data;
    const fn = methods[method];
    if (!fn) {
      const res: RpcResponse = {
        id,
        ok: false,
        error: { name: 'MethodNotFound', message: `Unknown worker method: ${method}` },
      };
      self.postMessage(res);
      return;
    }
    try {
      const result = await fn(...args);
      const res: RpcResponse = { id, ok: true, result };
      self.postMessage(res);
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      const res: RpcResponse = {
        id,
        ok: false,
        error: { name: e.name, message: e.message },
      };
      self.postMessage(res);
    }
  });
}
