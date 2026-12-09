import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  srcDir: '.',
  vite: () => ({
    plugins: [tailwindcss()],
    worker: { format: 'es' },
  }),
  manifest: ({ browser }) => ({
    name: browser === 'chrome' ? '__MSG_extNameChrome__' : '__MSG_extName__',
    short_name: '__MSG_extShortName__',
    description: '__MSG_extDescription__',
    homepage_url: 'https://github.com/frankdeng-github/TinySide',
    default_locale: 'en',
    minimum_chrome_version: '116',
    permissions: [
      'storage',
      'sidePanel',
      'contextMenus',
      'activeTab',
      'scripting',
      'offscreen',
    ],
    optional_permissions: ['userScripts'],
    optional_host_permissions: ['https://*/*', 'http://*/*'],
    side_panel: { default_path: 'sidepanel.html' },
    commands: {
      'open-side-panel': {
        suggested_key: { default: 'Alt+Shift+S' },
        description: '__MSG_cmdOpenSidePanel__',
      },
    },
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
  }),
});
