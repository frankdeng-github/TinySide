export type TabErrorCode = 'restricted' | 'permission' | 'noTab' | 'unknown';

const RESTRICTED_SCHEMES = [
  'chrome:',
  'edge:',
  'about:',
  'chrome-extension:',
  'extension:',
  'devtools:',
  'view-source:',
];

export function isRestrictedUrl(url?: string): boolean {
  if (!url) return false;
  const lower = url.trim().toLowerCase();
  if (RESTRICTED_SCHEMES.some((s) => lower.startsWith(s))) {
    return true;
  }
  if (
    lower.startsWith('https://chromewebstore.google.com') ||
    lower.startsWith('https://chrome.google.com/webstore') ||
    lower.startsWith('https://microsoftedge.microsoft.com/addons')
  ) {
    return true;
  }
  return false;
}

export function classifyTabError(err: unknown): Exclude<TabErrorCode, 'noTab'> {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (
    msg.includes('cannot access a chrome://') ||
    msg.includes('cannot access a edge://') ||
    msg.includes('cannot access contents of url "chrome') ||
    msg.includes('extensions gallery cannot be scripted') ||
    msg.includes('chrome web store')
  ) {
    return 'restricted';
  }
  if (
    msg.includes('cannot access contents of') ||
    msg.includes('activeTab') ||
    msg.includes('host permission') ||
    msg.includes('must request permission')
  ) {
    return 'permission';
  }
  return 'unknown';
}
