import { defineExtensionMessaging } from '@webext-core/messaging';
import type { TabErrorCode } from '../i18n/tabError';
import type { ToolId } from '../plugin/types';

export interface PagePerfResource {
  name: string;
  initiatorType: string;
  duration: number;
  transferSize: number;
}

export interface PagePerfSnapshot {
  url: string;
  ttfb: number;
  fcp: number | null;
  lcp: number | null;
  cls: number;
  longTaskCount: number;
  navigation: {
    dns: number;
    tcp: number;
    tls: number;
    ttfb: number;
    download: number;
    domParse: number;
    load: number;
    total: number;
  };
  resources: PagePerfResource[];
  memoryUsedMB?: number;
}

export interface CaptureSlice {
  dataUrl: string;
  y: number;
  viewportHeight: number;
}

export interface ProtocolMap {
  openWorkspace(data: { toolId: ToolId; handoffToken?: string }): void;
  syncIconAction(data: { iconAction: 'popup' | 'sidepanel' }): void;
  syncJsonAutoView(data: {
    enabled: boolean;
    origins: string[];
  }): { registered: boolean; count: number };
  formatActiveTabJson(): { ok: boolean; error?: string; errorCode?: TabErrorCode };
  pingOffscreen(): { ok: boolean; ts: number };
  captureVisibleTab(): { ok: true; dataUrl: string } | { ok: false; error: string; errorCode?: TabErrorCode };
  captureFullPage():
    | { ok: true; dataUrl: string; width: number; height: number; slices: number }
    | { ok: false; error: string; errorCode?: TabErrorCode };
  stitchCaptureOffscreen(data: {
    width: number;
    height: number;
    dpr: number;
    slices: CaptureSlice[];
  }): { ok: true; dataUrl: string } | { ok: false; error: string };
  togglePageRuler(): { ok: boolean; error?: string; errorCode?: TabErrorCode };
  collectPagePerf(): { ok: true; data: PagePerfSnapshot } | { ok: false; error: string; errorCode?: TabErrorCode };
  syncUserscripts(data: {
    scripts: Array<{
      id: string;
      matches: string[];
      enabled: boolean;
      code: string;
      runAt: 'document_start' | 'document_end' | 'document_idle';
    }>;
  }): { ok: boolean; registered: number; needsUserScriptsToggle?: boolean; error?: string };
  getActiveTabSelection(): {
    ok: boolean;
    text?: string;
    url?: string;
    title?: string;
    error?: string;
    errorCode?: TabErrorCode;
  };
}

export const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>();
