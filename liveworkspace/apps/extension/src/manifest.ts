// The extension's manifest (extension.md "What it may reach", blueprint EXT-S1), built per environment: production
// reaches the live sites, a development build the local port blocks.
import { siteOrigin, type Environment } from './shared/env';
import type { SiteId } from '@liveworkspace/sites';

const SITES: readonly SiteId[] = [
  'liveworkspace.app',
  'livediagram.app',
  'liveplanner.app',
  'livedocuments.app',
  'livedesign.app',
  'livehuddle.app',
  'liveknowledge.app',
  'livesites.app',
  'livemanage.app',
];

export const EXTENSION_NAME = 'liveworkspace';
export const EXTENSION_DESCRIPTION =
  'Find, capture and keep your liveworkspace diagrams, plans, docs, designs, spaces, pages, sites and people beside any tab.';

/** The hosts the extension always reaches: every site's own origin in the environment. */
export function hostPermissions(environment: Environment): string[] {
  return SITES.map((site) => `${siteOrigin(site, environment)}/*`);
}

export function buildManifest(
  environment: Environment,
  version: string,
): chrome.runtime.ManifestV3 {
  const icons = {
    16: 'icons/icon-16.png',
    32: 'icons/icon-32.png',
    48: 'icons/icon-48.png',
    128: 'icons/icon-128.png',
  };
  return {
    manifest_version: 3,
    name: environment === 'development' ? `${EXTENSION_NAME} (local)` : EXTENSION_NAME,
    short_name: EXTENSION_NAME,
    description: EXTENSION_DESCRIPTION,
    version,
    minimum_chrome_version: '123',
    icons,
    action: {
      default_popup: 'popup/index.html',
      default_icon: icons,
      default_title: EXTENSION_NAME,
    },
    background: { service_worker: 'background.js', type: 'module' },
    side_panel: { default_path: 'sidepanel/index.html' },
    options_page: 'options/index.html',
    chrome_url_overrides: { newtab: 'newtab/index.html' },
    permissions: [
      'storage',
      'alarms',
      'sidePanel',
      'contextMenus',
      'scripting',
      'activeTab',
      'notifications',
      'search',
      // To clear the pages' kept lists when the person signs out (background/kept.ts); the browser asks nothing for it.
      'offscreen',
    ],
    host_permissions: hostPermissions(environment),
    optional_host_permissions: ['<all_urls>'],
    commands: {
      _execute_action: {
        suggested_key: { default: 'Alt+Shift+L' },
        description: 'Open liveworkspace',
      },
      'command-bar': {
        suggested_key: { default: 'Alt+L' },
        description: 'Search and act on this page',
      },
      capture: {
        suggested_key: { default: 'Alt+Shift+S' },
        description: 'Capture part of this page',
      },
    },
    // liveworkspace's own sites may ask whether it is installed (background/external.ts); no other page can.
    externally_connectable: { matches: hostPermissions(environment) },
    web_accessible_resources: [
      { resources: ['icons/*'], matches: ['<all_urls>'], use_dynamic_url: true },
    ],
  };
}
