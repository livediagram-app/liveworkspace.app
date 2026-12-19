// @vitest-environment jsdom
// Bulk Create in Tools (docs/specs/007-editor/bulk-create.md "Who may use it", "In Tools"): under Automate, kept open
// beside the canvas, for an Editor only (not a Participant, a Viewer or a link visitor who may only view), on an
// unlocked, unconnected tab of pages that can be copied; its view opening inside Tools.
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Page } from '@livedesign/design';

vi.mock('./BulkCreateToolView', () => ({ BulkCreateToolView: () => <p>The fields</p> }));
const a4: Page = { id: 'p1', orientation: 'portrait' };
const host = vi.hoisted(() => ({ ctx: {} as Record<string, unknown> }));
const editorCtx = (over: Record<string, unknown> = {}) => ({
  can: { level: 'edit' },
  isReadOnly: false,
  isStructureReadOnly: false,
  activeTabLocked: false,
  activeTabConnected: false,
  pagesMode: { pages: [{ id: 'p1', orientation: 'portrait' }], edit: {} },
  ...over,
});
vi.mock('@/app/design/[id]/EditorContext', () => ({ useEditorContext: () => host.ctx }));

import { useToolsDoorItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import {
  BULK_CREATE_TOOL_ID,
  BulkCreateToolsPublisher,
  bulkCreateOffered,
  useBulkCreateToolsItem,
} from './bulk-create-tools-item';
import { setBulkCreatePeek } from './bulk-create-open';

afterEach(cleanup);

const offered = (over: Partial<Parameters<typeof bulkCreateOffered>[0]> = {}) =>
  bulkCreateOffered({
    canEdit: true,
    structureReadOnly: false,
    tabLocked: false,
    tabConnected: false,
    pages: [a4],
    editable: true,
    ...over,
  });

describe('bulkCreateOffered', () => {
  it('offers it to an Editor on a tab of blank, logo or wireframe pages', () => {
    expect(offered()).toBe(true);
    expect(offered({ pages: [{ ...a4, kind: 'logo', size: 'logo' }] })).toBe(true);
    expect(
      offered({ pages: [{ ...a4, kind: 'wireframe', size: 'device', device: 'iphone' }] }),
    ).toBe(true);
  });

  it('never to anyone who may not change the pages, nor on a locked, connected, photo or model tab', () => {
    expect(offered({ canEdit: false })).toBe(false);
    expect(offered({ structureReadOnly: true })).toBe(false);
    expect(offered({ editable: false })).toBe(false);
    expect(offered({ tabLocked: true })).toBe(false);
    expect(offered({ tabConnected: true })).toBe(false);
    expect(offered({ pages: [] })).toBe(false);
    expect(offered({ pages: [{ ...a4, kind: 'photo', size: 'photo' }] })).toBe(false);
    expect(offered({ pages: [{ ...a4, kind: 'model', size: 'model' }] })).toBe(false);
  });
});

describe('useBulkCreateToolsItem', () => {
  it('is Bulk Create under Automate, kept open beside the canvas, not pinned by default', async () => {
    const row = renderHook(() => useBulkCreateToolsItem(true)).result.current;
    expect(row).toMatchObject({
      id: BULK_CREATE_TOOL_ID,
      group: 'automate',
      label: 'Bulk Create',
      description: 'A page per row, from one template page.',
      keepOpen: true,
    });
    expect(row?.pinnedByDefault).toBeUndefined();
    render(<>{row?.view?.({ back: () => {}, close: () => {}, sheet: false, nest: () => {} })}</>);
    expect(await screen.findByText('The fields')).toBeTruthy();
    expect(renderHook(() => useBulkCreateToolsItem(false)).result.current).toBeNull();
  });

  it('steps aside while a phone peeks at the template', () => {
    const hook = renderHook(() => useBulkCreateToolsItem(true));
    expect(hook.result.current?.stepAside).toBe(false);
    act(() => setBulkCreatePeek(true));
    expect(hook.result.current?.stepAside).toBe(true);
    act(() => setBulkCreatePeek(false));
    expect(hook.result.current?.stepAside).toBe(false);
  });
});

describe('BulkCreateToolsPublisher', () => {
  function Door() {
    const items = useToolsDoorItems();
    return <p data-testid="door">{items.map((i) => i.id).join(',')}</p>;
  }
  const shown = () => {
    render(
      <>
        <BulkCreateToolsPublisher />
        <Door />
      </>,
    );
    const text = screen.getByTestId('door').textContent;
    cleanup();
    return text;
  };

  it('puts it in Tools for an Editor, and not for a Participant, a Viewer or a view-only visitor', () => {
    host.ctx = editorCtx();
    expect(shown()).toBe('bulk-create');
    host.ctx = editorCtx({ can: { level: 'participate' } });
    expect(shown()).toBe('');
    host.ctx = editorCtx({ can: { level: 'view' }, isReadOnly: true });
    expect(shown()).toBe('');
    host.ctx = editorCtx({ isReadOnly: true });
    expect(shown()).toBe('');
    host.ctx = editorCtx({ activeTabLocked: true });
    expect(shown()).toBe('');
  });
});
