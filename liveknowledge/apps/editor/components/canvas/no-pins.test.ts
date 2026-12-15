import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// liveknowledge is the exception (liveworkspace/docs/specs/004-index/footer-tools-menu.md "liveknowledge is the
// exception"; Thomas, 2026-12-15: "don't let me pin or unpin tools in liveknowledge, this app is an exception"): its
// editor publishes its preferences with pins off, so the shared Tools draws no pin and no line (the shared behaviour
// is locked in PinnedToolsStrip.test.tsx "an app without pins"), and its corner draws no pinned bar and offers none
// of its buttons as tools.
const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

describe('liveknowledge has no pins', () => {
  it('turns pins off where its editor publishes its preferences', () => {
    const view = read('../../app/document/[id]/EditorView.tsx');
    const call = view.slice(view.indexOf('usePublishPinnedTools({'));
    expect(call.slice(0, call.indexOf('});'))).toContain('pinning: false');
  });

  it('draws no pinned bar and publishes no corner tools', () => {
    const chrome = read('./CanvasChrome.tsx');
    expect(chrome).not.toContain('PinnedToolsStrip');
    expect(chrome).not.toContain('usePublishClusterTools');
    expect(chrome).toContain('<CollaborateClusterButton');
  });
});
