// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { accountCategories } from '../../account-model';
import { ExtensionPanel } from './ExtensionPanel';
import {
  EXTENSION_HELP_PATH,
  EXTENSION_STORE_URL,
  extensionHelpUrl,
  extensionInstallUrl,
} from './extension-links';

// Settings › Browser Extension (liveworkspace/docs/specs/010-site/site.md "Settings", Browser Extension): what it
// does, Add to Chrome (the store listing, or the help article until there is one) and Learn More.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const link = (name: string) =>
  [...host.querySelectorAll('a')].find((a) => a.textContent === name) as HTMLAnchorElement;

describe('Browser Extension', () => {
  it('sends Add to Chrome to the help article while the store listing is not published', () => {
    expect(EXTENSION_STORE_URL).toBeNull();
    act(() => root.render(<ExtensionPanel />));
    expect(host.textContent).toContain('a command bar on Alt L');
    expect(link('Add to Chrome').href).toBe(extensionHelpUrl());
    expect(link('Learn More').href).toContain(EXTENSION_HELP_PATH);
    expect(link('Add to Chrome').target).toBe('_blank');
    expect(link('Add to Chrome').rel).toContain('noopener');
    expect(host.textContent).toContain('Coming to the Chrome Web Store soon');
  });

  it('sends Add to Chrome to the store once the listing is published', () => {
    const store = 'https://chromewebstore.google.com/detail/liveworkspace/abc';
    act(() => root.render(<ExtensionPanel store={store} />));
    expect(link('Add to Chrome').href).toBe(store);
    expect(link('Learn More').href).toContain(EXTENSION_HELP_PATH);
    expect(host.textContent).not.toContain('Coming to the Chrome Web Store soon');
  });

  it('builds its links on liveworkspace.app', () => {
    expect(extensionHelpUrl('https://www.liveworkspace.app')).toBe(
      'https://www.liveworkspace.app/help/supported-devices/browser-extension/',
    );
    expect(extensionInstallUrl(null, 'https://www.liveworkspace.app')).toBe(
      'https://www.liveworkspace.app/help/supported-devices/browser-extension/',
    );
    expect(extensionInstallUrl('https://store/x', 'https://www.liveworkspace.app')).toBe(
      'https://store/x',
    );
  });

  it('is an Account category after Your Data, before the Developers’ API Tokens, where the host draws it', () => {
    const render = () => null;
    const section = {
      all: {},
      set: () => {},
      renderDataExport: render,
      renderExtension: render,
      renderTokens: render,
    };
    const categories = accountCategories(section);
    expect(categories.map((c) => c.id)).toEqual([
      'notifications',
      'privacy',
      'accessibility',
      'data',
      'extension',
      'tokens',
    ]);
    const row = categories.find((c) => c.id === 'extension')?.rows[0];
    expect(row).toMatchObject({
      kind: 'custom',
      key: 'browserExtension',
      label: 'Browser Extension',
    });
    expect(row?.kind === 'custom' && row.render).toBe(render);
    expect(accountCategories({ all: {}, set: () => {} }).some((c) => c.id === 'extension')).toBe(
      false,
    );
  });
});
