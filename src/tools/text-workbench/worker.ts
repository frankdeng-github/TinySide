import { exposeWorkerMethods } from '@/src/core/workers/rpc';
import {
  affixLines,
  analyzeTextStats,
  computeTextDiff,
  filterLines,
  joinLines,
  splitToLines,
  transformText,
} from './core';

export const textWorkbenchWorkerApi = {
  computeTextDiff,
  analyzeTextStats,
  transformText,
  affixLines,
  filterLines,
  joinLines,
  splitToLines,
};

export type TextWorkbenchWorkerApi = typeof textWorkbenchWorkerApi;

exposeWorkerMethods(textWorkbenchWorkerApi);
