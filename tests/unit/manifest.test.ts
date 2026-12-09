import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '../..');

describe('built manifest security & i18n', () => {
  it('has minimal permissions and no leaked host_permissions when built', () => {
    const chromeManifestPath = path.join(root, '.output/chrome-mv3/manifest.json');
    const edgeManifestPath = path.join(root, '.output/edge-mv3/manifest.json');
    if (!existsSync(chromeManifestPath) || !existsSync(edgeManifestPath)) {
      return;
    }

    const chromeManifest = JSON.parse(readFileSync(chromeManifestPath, 'utf-8'));
    const edgeManifest = JSON.parse(readFileSync(edgeManifestPath, 'utf-8'));

    expect(chromeManifest.host_permissions).toBeUndefined();
    expect(chromeManifest.content_scripts).toBeUndefined();
    expect(chromeManifest.optional_permissions).toContain('userScripts');
    expect(chromeManifest.default_locale).toBe('en');
    expect(chromeManifest.name).toBe('__MSG_extNameChrome__');

    expect(edgeManifest.host_permissions).toBeUndefined();
    expect(edgeManifest.content_scripts).toBeUndefined();
    expect(edgeManifest.optional_permissions).toContain('userScripts');
    expect(edgeManifest.name).toBe('__MSG_extName__');
  });
});
