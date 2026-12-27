// What the Start a Call Here tests share (liveworkspace/docs/specs/004-index/item-calls.md): a call, a browser tab, a
// Space, and an editor as far as a call needs one. Each test file mocks the index client, toasts and bindings itself.
import { act } from '@testing-library/react';
import { vi, type Mock } from 'vitest';
import { useState } from 'react';
import type { Item, ItemCallsRead, ItemMeeting } from '@liveworkspace/index-client';
import { useToolsDoorItems } from '../chrome/tools-door';
import type { ToolViewStep } from '../chrome/ChromeToolsMenu';
import { ItemCallButton } from './ItemCallButton';
import { ItemCallHost } from './ItemCallHost';

export const LINK = 'https://www.livehuddle.app/document/shared?s=abc';
// The call's tab enters by way of livehuddle's no-click sign-in (call-tabs.ts viaSilentSignIn).
export const ENTRY =
  'https://www.livehuddle.app/api/auth/silent?return=%2Fdocument%2Fshared%3Fs%3Dabc';

export const meeting = (over: Partial<ItemMeeting> = {}): ItemMeeting => ({
  id: 'ic_1',
  spaceId: 's1',
  link: LINK,
  people: 3,
  names: ['Ada', 'Ben', 'Cy'],
  startedAt: Date.now() - 600_000,
  endedAt: null,
  live: true,
  summary: null,
  plan: null,
  you: false,
  ...over,
});

export const reads = (live: ItemMeeting | null, meetings: ItemMeeting[] = live ? [live] : []) =>
  ({ live, meetings }) as ItemCallsRead;

// A browser tab as window.open answers it: blank (ours) or another origin's (reading where it is throws).
type FakeTab = {
  focus: Mock<() => void>;
  close: Mock<() => void>;
  opener: unknown;
  location: { href: string };
};
export function fakeTab(blank: boolean): FakeTab {
  const tab = {
    focus: vi.fn<() => void>(),
    close: vi.fn<() => void>(),
    opener: {},
    location: { href: 'about:blank' },
  };
  if (!blank)
    Object.defineProperty(tab, 'location', {
      get() {
        throw new DOMException('cross-origin', 'SecurityError');
      },
    });
  return tab;
}

// The footer's Tools as far as these tests need it: a row with a `view` draws it in place (as ChromeToolsMenu does),
// handed a context whose `nest` is recorded and whose close leaves the view.
export const nested: { current: ToolViewStep | null } = { current: null };
export function Tools({ sheet = false }: { sheet?: boolean }) {
  const rows = useToolsDoorItems();
  const [open, setOpen] = useState<string | null>(null);
  const [nest] = useState(() => (step: ToolViewStep | null) => {
    nested.current = step;
  });
  const shown = rows.find((r) => r.id === open);
  return (
    <div>
      {rows.map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => (r.view ? setOpen(r.id) : r.onSelect(null))}
        >
          Tool {r.label}
        </button>
      ))}
      {shown?.view ? (
        <div data-test-tool-view="">
          <button type="button" onClick={() => setOpen(null)}>
            Close Tools
          </button>
          {shown.view({ back: () => setOpen(null), close: () => setOpen(null), sheet, nest })}
        </div>
      ) : null}
    </div>
  );
}

export function Editor(props: Partial<Parameters<typeof ItemCallHost>[0]> = {}) {
  return (
    <>
      <ItemCallHost
        app="livediagram"
        itemId="D1"
        title="Retro"
        signedIn
        enabled
        share={{ code: 'link1' }}
        {...props}
      />
      <ItemCallButton />
      <Tools />
    </>
  );
}

export const flush = () => act(async () => {});

// A livehuddle Space the person may choose (choosableSpaces), or one they may not with `over`.
export const space = (id: string, title: string, over: Partial<Item> = {}): Item =>
  ({
    id,
    title,
    app: 'livehuddle',
    access: 'edit',
    sharedVia: null,
    trashedAt: null,
    archivedAt: null,
    teamId: null,
    updatedAt: 1,
    summary: null,
    ...over,
  }) as unknown as Item;
