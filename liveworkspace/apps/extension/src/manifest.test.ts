import { describe, expect, it } from 'vitest';
import { buildManifest, hostPermissions } from './manifest';

describe('manifest', () => {
  it('reaches only the sites in production, with every page an optional extra', () => {
    const m = buildManifest('production', '1.2.3');
    expect(m.manifest_version).toBe(3);
    expect(m.version).toBe('1.2.3');
    expect(m.name).toBe('liveworkspace');
    expect(m.host_permissions).toEqual(hostPermissions('production'));
    expect(m.host_permissions).toHaveLength(9);
    expect(
      m.host_permissions?.every((h) => h.startsWith('https://www.') && h.endsWith('.app/*')),
    ).toBe(true);
    expect(m.host_permissions).toContain('https://www.livesites.app/*');
    expect(m.host_permissions).toContain('https://www.livemanage.app/*');
    expect(m.optional_host_permissions).toEqual(['<all_urls>']);
    // Only the sites' own pages may message it (Settings › Browser Extension asking whether it is installed).
    expect(m.externally_connectable).toEqual({ matches: hostPermissions('production') });
    // For the page that clears the kept lists at a sign-out; the browser asks the person nothing for it.
    expect(m.permissions).toContain('offscreen');
    expect(m.permissions).not.toContain('tabs');
    expect(m.permissions).not.toContain('cookies');
    // The side panel frames no editor, so no header is rewritten.
    expect((m.permissions ?? []).some((p) => p.startsWith('declarativeNetRequest'))).toBe(false);
  });

  it('reaches the local port blocks in a development build, and says so in its name', () => {
    const m = buildManifest('development', '0.1.0');
    expect(m.name).toBe('liveworkspace (local)');
    expect(m.host_permissions).toContain('http://localhost:3000/*');
  });

  it('wires every surface and shortcut', () => {
    const m = buildManifest('production', '0.1.0') as chrome.runtime.ManifestV3 &
      Record<string, unknown>;
    expect(m.action?.default_popup).toBe('popup/index.html');
    expect(m.background).toEqual({ service_worker: 'background.js', type: 'module' });
    expect(m.side_panel).toEqual({ default_path: 'sidepanel/index.html' });
    expect(m.chrome_url_overrides).toEqual({ newtab: 'newtab/index.html' });
    expect(Object.keys(m.commands ?? {})).toEqual(['_execute_action', 'command-bar', 'capture']);
  });
});
