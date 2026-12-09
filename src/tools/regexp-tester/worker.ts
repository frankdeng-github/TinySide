import { exposeWorkerMethods } from '@/src/core/workers/rpc';
import { runRegex } from './core';

export const regexpWorkerApi = {
  runRegex,
};

export type RegexpWorkerApi = typeof regexpWorkerApi;

exposeWorkerMethods(regexpWorkerApi);
