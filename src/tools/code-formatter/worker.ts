import { exposeWorkerMethods } from '@/src/core/workers/rpc';
import { formatCode, minifyCode } from './core';

export const codeFormatterWorkerApi = {
  formatCode,
  minifyCode,
};

export type CodeFormatterWorkerApi = typeof codeFormatterWorkerApi;

exposeWorkerMethods(codeFormatterWorkerApi);
