// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@livesites/design';
import { useClipboard } from './useClipboard';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// Words typed in a site's frame sit in its shadow root: a paste there reaches the document retargeted to the frame's
// host. The canvas must still see it as a paste into words being typed, and leave it to the browser.

function harness() {
  let elements: Element[] = [];
  renderHook(() =>
    useClipboard({
      isReadOnly: false,
      embedMode: false,
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set<string>() }),
      editingId: null,
      setEditingId: vi.fn(),
      activeTab: { id: 't', name: 'Home', elements },
      commit: (m) => {
        elements = m(elements);
      },
      setSelectedId: () => {},
      setMultiSelectedIds: () => {},
      ownerId: 'me',
      siteId: 'd',
      toast: { error: vi.fn() } as never,
    }),
  );
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('a paste into words typed in a shadow root', () => {
  it('is left to the browser, never claimed for the canvas', () => {
    harness();
    const host = document.createElement('div');
    document.body.append(host);
    const p = document.createElement('p');
    p.contentEditable = 'plaintext-only';
    // jsdom does not implement isContentEditable; every browser does.
    Object.defineProperty(p, 'isContentEditable', { value: true });
    host.attachShadow({ mode: 'open' }).append(p);
    const event = new Event('paste', { bubbles: true, cancelable: true, composed: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: () => 'sixty', files: [], items: [] },
    });
    p.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
