// @vitest-environment jsdom
// The chips on a template's connected elements (docs/specs/007-editor/bulk-create.md "2. Fields"): `{Column}` at each
// one's corner while the tool is open on that tab, amber for a column the data lacks, hidden from assistive tech.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element, Tab } from '@livedesign/design';

const host = vi.hoisted(() => ({ ctx: null as null | { activeTab: Tab } }));
vi.mock('@/app/design/[id]/EditorContext', () => ({ useOptionalEditorContext: () => host.ctx }));

import { BulkFieldChips } from './BulkFieldChips';
import { setBulkCreateOpen } from './bulk-create-open';

const els: Element[] = [
  { id: 'name', type: 'text', x: 10, y: 20, width: 100, height: 20, label: 'Jane' },
  { id: 'role', type: 'text', x: 10, y: 60, width: 100, height: 20, label: 'Lead' },
];
const tab: Tab = {
  id: 't',
  name: 'T',
  pages: [{ id: 'p1', orientation: 'portrait', bulkFields: { name: 'Name', role: 'Role' } }],
  elements: els,
};

afterEach(() => {
  cleanup();
  act(() => setBulkCreateOpen(null));
});

describe('BulkFieldChips', () => {
  it('draws a chip per connected element while the tool is open on the tab', () => {
    host.ctx = { activeTab: tab };
    const { container, rerender } = render(<BulkFieldChips elements={els} tabId="t" />);
    expect(container.querySelector('[data-bulk-chips]')).toBeNull();
    act(() =>
      setBulkCreateOpen({ tabId: 't', templateId: 'p1', columns: ['Name'], focusId: 'name' }),
    );
    rerender(<BulkFieldChips elements={els} tabId="t" />);
    const layer = container.querySelector('[data-bulk-chips]')!;
    expect(layer.getAttribute('aria-hidden')).toBe('true');
    expect(layer.textContent).toBe('{Name}{Role}');
    expect(container.querySelector('[data-bulk-chip="role"] span')!.className).toContain(
      'bg-amber-600',
    );
    expect(container.querySelector('[data-bulk-chip="name"] span')!.className).toContain('ring-2');
    // Another tab draws none.
    rerender(<BulkFieldChips elements={els} tabId="other" />);
    expect(container.querySelector('[data-bulk-chips]')).toBeNull();
  });
});
