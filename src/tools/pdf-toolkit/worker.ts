import { exposeWorkerMethods } from '@/src/core/workers/rpc';
import { imagesToPdf, inspectPdf, mergePdfs, splitAndRotatePdf, stampPdf } from './core';

export const pdfToolkitWorkerApi = {
  inspectPdf,
  mergePdfs,
  splitAndRotatePdf,
  imagesToPdf,
  stampPdf,
};

export type PdfToolkitWorkerApi = typeof pdfToolkitWorkerApi;

exposeWorkerMethods(pdfToolkitWorkerApi);
