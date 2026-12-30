// @vitest-environment jsdom
// Cards through Connect Content and the Design panel's From (docs/specs/050-connected-content/connected-content.md
// "Cards"): one read, asked for once the plan's fields are known, with every part pinned; a field that has gone said
// in the panel; and a plan that can't be opened offering Try Again.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite, buildSection } from '@livesites/templates/site';
import { insertSection, type SectionSource, type Site } from '@livesites/design/site';
import { fixtureCards, fixtureCardsOutline } from '@liveworkspace/connected-content/fixtures-more';
import { setSiteEditor } from '../site-editor-store';
import { ConnectContentSheet } from './ConnectContentSheet';
import { ConnectedFrom } from './ConnectedFrom';
import { resetConnectedForTests } from './connected-store';

type CardsLink = Extract<SectionSource, { kind: 'cards' }>;
const host = vi.hoisted(() => ({
  site: null as Site | null,
  read: vi.fn<(owner: string, source: never) => Promise<unknown>>(),
  planCards: vi.fn<() => Promise<unknown>>(),
}));
vi.mock('../useSite', () => ({
  useSite: () => ({
    site: host.site,
    canEdit: true,
    commit: (fn: (s: Site) => Site) => {
      host.site = fn(host.site!);
    },
  }),
}));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ selfParticipant: { id: 'user_1' } }),
}));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/components/publish/usePublishStatus', () => ({ useChangedSourcesToPublish: () => [] }));
vi.mock('@/lib/api/connected', () => ({
  connectedApi: { items: () => new Promise(() => {}), read: host.read, planCards: host.planCards },
  connectedPictureUrl: () => Promise.resolve(null),
  ConnectedError: class extends Error {},
}));

const link: CardsLink = {
  kind: 'cards',
  app: 'liveplanner',
  itemId: 'plan_menu',
  name: 'Spring Menu',
  sort: 'board',
  count: 12,
  show: 'menu',
};
const section = () => host.site!.sections.find((s) => s.kind === 'cards')!;
const linked = () => section().source as CardsLink;

beforeEach(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  resetConnectedForTests();
  host.read.mockReset();
  host.read.mockImplementation((_o, source) =>
    Promise.resolve(fixtureCards(source, 'Spring Menu')),
  );
  host.planCards.mockReset();
  host.planCards.mockImplementation(() => Promise.resolve(fixtureCardsOutline()));
  const site = blankSite('Harbour');
  host.site = insertSection(site, site.pages[0]!.id, {
    ...buildSection('cards.menu'),
    source: link,
  });
  setSiteEditor({ panel: 'connect', connectFor: section().id });
});
afterEach(() => {
  cleanup();
  setSiteEditor({ panel: null, connectFor: null });
});

describe('Cards in Connect Content', () => {
  it('reads once, with every part pinned, and Connect writes the ids', async () => {
    render(<ConnectContentSheet />);
    const save = await screen.findByRole('button', { name: 'Save Changes' });
    await waitFor(() => expect(save).toHaveProperty('disabled', false));
    expect(host.read).toHaveBeenCalledTimes(1);
    const slots = { title: 'title', price: 'f-price', badge: 'f-dietary', body: 'description' };
    expect(host.read.mock.lastCall![1]).toMatchObject({ slots });
    fireEvent.click(save);
    expect(linked().slots).toMatchObject(slots);
  });

  it('reads the sheet picked, and says it is rows that go public', async () => {
    render(<ConnectContentSheet />);
    fireEvent.change(await screen.findByRole('combobox', { name: 'Show From' }), {
      target: { value: 'sheet:sheet_menu' },
    });
    expect(await screen.findByText(/^Publishing shows these rows/)).toBeTruthy();
    await waitFor(() => expect(host.read.mock.lastCall![1]).toMatchObject({ sheet: 'sheet_menu' }));
  });
});

describe("Cards in the Design panel's From", () => {
  it('says a chosen field has gone, and writes another at once', async () => {
    section().source = { ...link, slots: { price: 'f-gone' } };
    const { rerender } = render(<ConnectedFrom section={section()} />);
    const price = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'Price' });
    expect(price.selectedOptions[0]!.textContent).toBe('Missing');
    fireEvent.change(price, { target: { value: 'f-price' } });
    expect(linked().slots).toMatchObject({ price: 'f-price', title: 'title' });
    rerender(<ConnectedFrom section={section()} />);
    await waitFor(() => expect(price.selectedOptions[0]!.textContent).toBe('Price'));
  });

  it("offers Try Again when the plan's fields can't be read", async () => {
    host.planCards.mockImplementationOnce(() => Promise.reject(new Error('offline')));
    render(<ConnectedFrom section={section()} />);
    expect(await screen.findByText(/Couldn't open it/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByRole('combobox', { name: 'Show From' })).toBeTruthy();
  });
});
