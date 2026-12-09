import { exposeWorkerMethods } from '@/src/core/workers/rpc';
import {
  escapeJson,
  formatJson,
  minifyJson,
  sortJsonKeys,
  unescapeJson,
} from './core';

export const jsonWorkerApi = {
  formatJson,
  minifyJson,
  sortJsonKeys,
  escapeJson,
  unescapeJson,
};

export type JsonWorkerApi = typeof jsonWorkerApi;

exposeWorkerMethods(jsonWorkerApi);
