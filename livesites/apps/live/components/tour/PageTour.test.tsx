// @vitest-environment jsdom
// Show Me on a page (docs/specs/007-editor/pages-tour.md, show-me.md): every page's panel
// runs its kind's track on that page, opening the real controls a step is about and closing them again.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { layOutPages, pageKindOf, type Page } from '@livesites/design';
import type { PageEdits } from '@/hooks/editor/usePagesMode';
import { useFollowPagePanelRequests } from '@/lib/page-panel-request';
import { track } from '@/lib/telemetry';
import { PagePanel, type PagePanelTab } from '@/components/canvas/PagePanel';
import { PAGE_TOUR_HELP, PageShowMeButton, PageTourStage, usePageTour } from './PageTour';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
// jsdom lays nothing out, so "on screen" is just "in the design" here.
vi.mock('@liveworkspace/workbench/components/tour/tour-dom', async (actual) => ({
  ...(await actual<typeof import('@liveworkspace/workbench/components/tour/tour-dom')>()),
  waitForSelector: async (selector: string) => document.querySelector<HTMLElement>(selector),
  isOnScreen: (selector: string) => document.querySelector(selector) !== null,
}));
afterEach(() => {
  cleanup();
  vi.mocked(track).mockClear();
});

const page = (kind: Page['kind'], over: Partial<Page> = {}): Page => ({
  id: `${kind}-1`,
  orientation: 'portrait',
  kind,
  ...over,
});

const edits = (): PageEdits =>
  ({
    rename: vi.fn(),
    setBackground: vi.fn(),
    applyToAllReach: vi.fn(() => 0),
    applyBackgroundToAll: vi.fn(),
    copyBackground: vi.fn(() => false),
    setSize: vi.fn(),
    setOrientation: vi.fn(),
    canDuplicate: () => true,
    canMove: () => false,
    applyLayout: vi.fn(),
    previewLayout: vi.fn(),
    contentCount: () => 0,
    isLocked: () => false,
    removePage: vi.fn(),
  }) as unknown as PageEdits;

// A title-bar popover, cut down: its button toggles it, and a pick closes it.
function TitlePopover({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={name} aria-expanded={open} onClick={() => setOpen(!open)} />
      {open ? (
        <div role="dialog" aria-label={name} data-anchored-popover="">
          <button type="button" onClick={() => setOpen(false)}>
            Pick {name}
          </button>
        </div>
      ) : null}
    </>
  );
}

// CanvasPages' wiring, cut down: the page and its title bar, the +, its panel, and the tour.
function Page({ of, deleted = false }: { of: Page; deleted?: boolean }) {
  const [opened, setOpened] = useState<{ id: string; tab: PagePanelTab; seq?: number } | null>({
    id: of.id,
    tab: 'page',
  });
  useFollowPagePanelRequests(setOpened);
  const { tour, kind, freeze } = usePageTour((id) => id === of.id && !deleted);
  const laid = layOutPages([of])[0]!;
  const ofKind = pageKindOf(of) ?? 'wireframe';
  return (
    <div>
      {deleted ? null : (
        <div data-page-id={of.id} data-page-kind={ofKind}>
          <button type="button" data-tour-id="page-name">
            Page
          </button>
          <TitlePopover name="Layout" />
          <TitlePopover name="Background" />
          <TitlePopover name="Style" />
          <TitlePopover name="Text" />
          <button type="button" data-tour-id="page-cog" aria-label="Page settings" />
        </div>
      )}
      <button type="button" data-tour-id="add-page" aria-label="Add Page" />
      {opened && !deleted ? (
        <PagePanel
          key={opened.seq ?? 0}
          page={laid}
          count={1}
          getAnchor={() => undefined}
          edit={edits()}
          onClose={() => setOpened(null)}
          showMe={{
            button: <PageShowMeButton tour={tour} onStart={() => freeze(of.id, ofKind)} />,
            article: PAGE_TOUR_HELP[ofKind].article,
          }}
        />
      ) : null}
      <PageTourStage tour={tour} kind={kind} />
    </div>
  );
}

const settle = (ms = 30) => act(async () => new Promise((r) => setTimeout(r, ms)));
// The card's Next waits while the next step prepares (aria-disabled): press it once it is ready.
const next = async () => {
  const button = await waitFor(() => {
    const b = screen.getByRole('button', { name: /next/i });
    expect(b.getAttribute('aria-disabled')).toBeNull();
    return b;
  });
  fireEvent.click(button);
  await settle();
};
// The steps load at the press: wait for the first step card.
const showMe = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Show Me' }));
  await waitFor(() => expect(screen.getByRole('dialog', { name: /^Show Me step 1/ })).toBeTruthy());
  await settle();
};
const stepDialog = (title: RegExp) => screen.getByRole('dialog', { name: title });
// Under load a step lands a beat after Next: wait for what it shows.
const shows = (check: () => void) => waitFor(check);

describe('Show Me on every page', () => {
  it('heads a wireframe page’s panel beside its own Help', () => {
    render(<Page of={page('wireframe')} />);
    expect(screen.getByRole('button', { name: 'Show Me' })).toBeTruthy();
    const help = document.querySelector<HTMLAnchorElement>('[data-page-panel] a[href]');
    expect(help?.getAttribute('href')).toBe('/help/site/pages-and-routes/');
  });
});

describe('a wireframe page’s Show Me', () => {
  it('opens the page’s panel on its device, and closes it after', async () => {
    render(<Page of={page('wireframe')} />);
    await showMe();
    expect(track).toHaveBeenCalledWith('UI', 'Started', 'WireframeTour');
    await shows(() => expect(stepDialog(/^Show Me step 1 of 5: Your Page/)).toBeTruthy());
    await next(); // Layout
    await next(); // Background
    await next();
    await shows(() => expect(stepDialog(/Device/)).toBeTruthy());
    await shows(() => expect(document.querySelector('[data-page-panel]')).not.toBeNull());
    await next();
    await shows(() => expect(document.querySelector('[data-page-panel]')).toBeNull());
    await shows(() => expect(stepDialog(/Add a Page/)).toBeTruthy());
  });
});

describe('a page’s Show Me ending', () => {
  it('ends with its page, sending no Ended event', async () => {
    const { rerender } = render(<Page of={page('wireframe')} />);
    await showMe();
    await next(); // Layout
    await shows(() => expect(stepDialog(/^Show Me step 2/)).toBeTruthy());
    rerender(<Page of={page('wireframe')} deleted />);
    await settle();
    expect(screen.queryByRole('dialog', { name: /^Show Me step/ })).toBeNull();
    expect(track).not.toHaveBeenCalledWith('UI', 'Ended', expect.anything());
  });
});
