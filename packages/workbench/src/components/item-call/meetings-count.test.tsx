// @vitest-environment jsdom
// Meetings' count on its Tools icon (liveworkspace/docs/specs/004-index/item-calls.md "Meetings"; footer-tools-menu.md
// "Marks on an icon"; Work Tracker 1675): the item's meetings from the read the Call button already holds, none until
// it lands or with none, "20+" at the read's cap, and no read of its own however often Tools renders it.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ITEM_CALLS_READ_MAX,
  type ItemCallsRead,
  type ItemMeeting,
} from '@liveworkspace/index-client';

const { itemCalls } = vi.hoisted(() => ({ itemCalls: vi.fn() }));
vi.mock('../../lib/index-client', () => ({
  indexClient: { itemCalls, startItemCall: vi.fn(), listItems: vi.fn() },
}));
vi.mock('../../bindings', () => ({
  workbench: {
    track: vi.fn(),
    readPreferences: () => ({}),
    api: { currentBearer: async () => null },
  },
}));

import { useToolsDoorItems } from '../chrome/tools-door';
import { toolCountLabel } from '../chrome/ChromeToolsMenu';
import { ItemCallHost } from './ItemCallHost';
import { deleteMeeting, setCallSource } from './item-call-store';
import { emitSourceChanged } from '../sheet-links/sheet-link-signal';

const meeting = (i: number): ItemMeeting => ({
  id: `ic_${i}`,
  spaceId: null,
  link: '',
  people: 0,
  names: [],
  startedAt: Date.now() - i * 60_000,
  endedAt: Date.now() - i * 60_000 + 1,
  live: false,
  summary: null,
  plan: null,
  you: false,
});
const read = (n: number): ItemCallsRead => ({
  live: null,
  meetings: Array.from({ length: n }, (_, i) => meeting(i)),
});

// What Tools would draw on Meetings' icon: its count's spoken label.
function Count() {
  const row = useToolsDoorItems().find((r) => r.id === 'meetings');
  if (!row) return <p>No row</p>;
  return <p>Count: {row.count ? toolCountLabel(row.count) || 'none' : 'unset'}</p>;
}

const editor = () =>
  render(
    <>
      <ItemCallHost app="livediagram" itemId="D1" title="Retro" signedIn enabled />
      <Count />
    </>,
  );
const flush = () => act(async () => {});

beforeEach(() => {
  itemCalls.mockReset();
});
afterEach(() => {
  cleanup();
  setCallSource(null);
});

describe('Meetings’ count', () => {
  it('shows none until the read lands, then counts its meetings', async () => {
    let land: (r: ItemCallsRead) => void = () => undefined;
    itemCalls.mockReturnValue(new Promise<ItemCallsRead>((r) => (land = r)));
    editor();
    expect(screen.getByText('Count: none')).toBeTruthy();
    await act(async () => land(read(3)));
    expect(screen.getByText('Count: 3 meetings')).toBeTruthy();
    expect(itemCalls).toHaveBeenCalledTimes(1);
  });

  it('shows none for an item with no meetings', async () => {
    itemCalls.mockResolvedValue(read(0));
    editor();
    await flush();
    expect(screen.getByText('Count: none')).toBeTruthy();
  });

  it('drops by one as a meeting is deleted, and stays 20+ where a longer history fills its place', async () => {
    const remover = { deleteMeeting: async () => undefined };
    itemCalls.mockResolvedValue(read(3));
    editor();
    await flush();
    itemCalls.mockReturnValue(new Promise(() => undefined));
    await act(async () => deleteMeeting('ic_1', remover));
    // At once, before the read behind it lands.
    expect(screen.getByText('Count: 2 meetings')).toBeTruthy();
    itemCalls.mockResolvedValue(read(ITEM_CALLS_READ_MAX));
    await act(async () => deleteMeeting('ic_2', remover));
    expect(screen.getByText('Count: 20+ meetings')).toBeTruthy();
  });

  it('says one meeting, and 20+ at the read’s cap', async () => {
    itemCalls.mockResolvedValue(read(1));
    editor();
    await flush();
    expect(screen.getByText('Count: 1 meeting')).toBeTruthy();
    itemCalls.mockResolvedValue(read(ITEM_CALLS_READ_MAX));
    // The room's word reads again; the count follows, with no read of its own.
    await act(async () =>
      emitSourceChanged({ app: 'livediagram', itemId: 'D1', sheetIds: [], calls: true }),
    );
    expect(screen.getByText('Count: 20+ meetings')).toBeTruthy();
    expect(itemCalls).toHaveBeenCalledTimes(2);
  });
});
