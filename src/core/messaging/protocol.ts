import { defineExtensionMessaging } from '@webext-core/messaging';
import type { ToolId } from '../plugin/types';

export interface ProtocolMap {
  openWorkspace(data: { toolId: ToolId; handoffToken?: string }): void;
  syncIconAction(data: { iconAction: 'popup' | 'sidepanel' }): void;
  syncJsonAutoView(data: {
    enabled: boolean;
    origins: string[];
  }): { registered: boolean; count: number };
  formatActiveTabJson(): { ok: boolean; error?: string };
  pingOffscreen(): { ok: boolean; ts: number };
}

export const { sendMessage, onMessage } = defineExtensionMessaging<ProtocolMap>();
