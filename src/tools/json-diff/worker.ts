import { exposeWorkerMethods } from '@/src/core/workers/rpc';
import { diffJson } from './core';

export const jsonDiffWorkerApi = {
  diffJson,
};

export type JsonDiffWorkerApi = typeof jsonDiffWorkerApi;

exposeWorkerMethods(jsonDiffWorkerApi);
