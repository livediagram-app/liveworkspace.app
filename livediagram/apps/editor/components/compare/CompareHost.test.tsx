// @vitest-environment jsdom
// Where Compare Versions opens and who may revert in it (docs/specs/013-workspace/compare-versions.md "Where it opens",
// "Share roles"; blueprint CV5, CV8, CV13), and History's change pins.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChangesetSummary } from '@livediagram/api-schema';
import { tabOf } from './__fixtures__/compare-tabs';

const m = vi.hoisted(() => ({
  ctx: {} as Record<string, unknown>,
  selectTab: vi.fn(),
  track: vi.fn(),
  apiRevertChangeset: vi.fn(),
  apiListChangesets: vi.fn(),
  viewProps: [] as Record<string, unknown>[],
}));
vi.mock('@/app/document/[id]/EditorContext', () => ({ useEditorContext: () => m.ctx }));
vi.mock('@/app/document/[id]/useSelectTab', () => ({ useSelectTab: () => m.selectTab }));
vi.mock('@/lib/telemetry', () => ({ track: m.track }));
vi.mock('@/lib/api-client', () => ({
  apiRevertChangeset: m.apiRevertChangeset,
  apiListChangesets: m.apiListChangesets,
}));
vi.mock('@liveworkspace/snapshots/ui', () => ({ useSnapshotsDoor: () => null }));
vi.mock('next/dynamic', () => ({
  default: () =>
    function View(props: Record<string, unknown>) {
      m.viewProps.push(props);
      return <div role="dialog" aria-label="Compare Versions" />;
    },
}));

import { CompareHost } from './CompareHost';
import { closeCompare, openCompare } from './compare-store';
import { changePin, countsWords, useChangePins } from './useChangePins';

const TABS = [tabOf([], { id: 't1', name: 'Checkout' }), tabOf([], { id: 't2', name: 'Billing' })];
const context = (over: Record<string, unknown> = {}) => ({
  activeId: 't1',
  tabs: TABS,
  documentId: 'd1',
  sessionShareCode: null,
  can: { level: 'edit' },
  isReadOnly: false,
  selfParticipant: { id: 'u1' },
  ...over,
});

afterEach(() => {
  act(() => closeCompare());
  cleanup();
  m.viewProps.length = 0;
  vi.clearAllMocks();
});

describe('CompareHost', () => {
  it('draws nothing until a compare opens, then brings its tab into view and counts it', () => {
    m.ctx = context();
    render(<CompareHost />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => openCompare({ tabId: 't2', from: { kind: 'change', id: 'cs_1' } }));
    expect(screen.getByRole('dialog', { name: 'Compare Versions' })).toBeTruthy();
    expect(m.selectTab).toHaveBeenCalledWith('t2');
    expect(m.track).toHaveBeenCalledWith('UI', 'Opened', 'CompareVersions');
    const props = m.viewProps.at(-1)!;
    expect((props.tab as { id: string }).id).toBe('t2');
    expect(props.canRevert).toBe(true);
    expect(props.source).toMatchObject({
      documentId: 'd1',
      ownerId: 'u1',
      tabId: 't2',
      shareCode: null,
    });
    act(() => (props.onClose as () => void)());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('hands focus to the canvas on close when what opened it is gone (Search)', () => {
    m.ctx = context();
    render(
      <>
        <main tabIndex={0} data-region="canvas" aria-label="Canvas" />
        <CompareHost />
      </>,
    );
    act(() => openCompare({ tabId: 't1', from: null }));
    (document.activeElement as HTMLElement | null)?.blur();
    act(() => closeCompare());
    expect(document.activeElement).toBe(screen.getByRole('main', { name: 'Canvas' }));
  });

  it('leaves focus where it is when something still holds it', () => {
    m.ctx = context();
    render(
      <>
        <main tabIndex={0} data-region="canvas" aria-label="Canvas" />
        <button type="button">Opener</button>
        <CompareHost />
      </>,
    );
    act(() => openCompare({ tabId: 't1', from: null }));
    const opener = screen.getByRole('button', { name: 'Opener' });
    opener.focus();
    act(() => closeCompare());
    expect(document.activeElement).toBe(opener);
  });

  it('reverts through the changeset revert, and counts it', async () => {
    m.ctx = context({ sessionShareCode: 'CODE' });
    m.apiRevertChangeset.mockResolvedValue({ reverted: 1, kept: [] });
    render(<CompareHost />);
    act(() => openCompare({ tabId: 't1', from: null }));
    const props = m.viewProps.at(-1)!;
    await (props.onRevert as (id: string) => Promise<unknown>)('cs_9');
    expect(m.apiRevertChangeset).toHaveBeenCalledWith('u1', 'd1', 'cs_9', 'CODE');
    (props.onReverted as () => void)();
    expect(m.track).toHaveBeenCalledWith('UI', 'Reverted', 'CompareVersions');
  });

  it('lets a Viewer compare but never revert', () => {
    m.ctx = context({ can: { level: 'view' }, isReadOnly: true });
    render(<CompareHost />);
    act(() => openCompare({ tabId: 't1', from: null }));
    expect(m.viewProps.at(-1)!.canRevert).toBe(false);
  });

  it('closes when its tab is not in the document (a tab-scoped link sees its tab alone)', () => {
    m.ctx = context({ tabs: [TABS[0]] });
    render(<CompareHost />);
    act(() => openCompare({ tabId: 't2', from: null }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

const CHANGE: ChangesetSummary = {
  id: 'cs_1',
  tabId: 't2',
  rev: 3,
  author: { name: 'Ana', color: '#000' },
  agent: true,
  credit: 'Claude for Ana',
  summary: 'add retries',
  counts: { added: 2, changed: 1, removed: 0 },
  revertOf: null,
  createdAt: 1_700_000_000_000,
};

function Pins() {
  const pins = useChangePins();
  return (
    <ul>
      {pins.map((p) => (
        <div key={p.key}>{p.render(true)}</div>
      ))}
    </ul>
  );
}

describe('History change pins', () => {
  it('pins each change, counted as an event, with Compare opening that tab before it', async () => {
    m.ctx = context();
    m.apiListChangesets.mockResolvedValue([CHANGE]);
    render(
      <>
        <Pins />
        <CompareHost />
      </>,
    );
    expect(await screen.findByText('add retries')).toBeTruthy();
    expect(screen.getByText('AI Change')).toBeTruthy();
    expect(screen.getByText(/Claude for Ana · Billing · 2 added, 1 changed/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Compare Billing before add retries with now' }),
    );
    expect(await screen.findByRole('dialog', { name: 'Compare Versions' })).toBeTruthy();
    expect(m.viewProps.at(-1)!.from).toEqual({ kind: 'change', id: 'cs_1' });
  });

  it('reads a pin from a change with no summary, on a tab since deleted, without Compare', () => {
    const pin = changePin({ ...CHANGE, summary: null, revertOf: 'cs_0' }, null, vi.fn());
    expect(pin.counts).toBe('event');
    render(<ul>{pin.render(false)}</ul>);
    expect(screen.getByText('Claude for Ana’s change')).toBeTruthy();
    expect(screen.getByText('AI Change Reverted')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Compare/ })).toBeNull();
    expect(countsWords({ added: 0, changed: 0, removed: 3 })).toBe('3 removed');
    expect(countsWords({ added: 0, changed: 0, removed: 0 })).toBe('No elements changed');
  });
});
