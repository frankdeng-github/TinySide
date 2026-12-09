import { exposeWorkerMethods } from '@/src/core/workers/rpc';
import { convertRows, parseCsvText, parseXlsxArrayBuffer } from './core';

export const sheetWorkerApi = {
  parseCsvText,
  parseXlsxArrayBuffer,
  convertRows,
};

export type SheetWorkerApi = typeof sheetWorkerApi;

exposeWorkerMethods(sheetWorkerApi);
