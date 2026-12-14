import { describe, expect, it, vi } from 'vitest';
import type { LinkCard } from '../../background/links';
import type { ItemView } from '../../shared/types';
import { hereWords, renderCard, type CardActions } from './card';

const link = { app: 'livediagram' as const, id: 'abc123', tab: null };
const item: ItemView = {
  id: 'abc123',
  app: 'livediagram',
  title: 'Checkout Flow',
  url: 'u',
  teamId: null,
  updatedAt: Date.now() - 60_000,
  summary: null,
  editor: 'Sam Rivera',
  call: null,
};

function acts(over: Partial<CardActions> = {}): CardActions {
  return {
    open: vi.fn(),
    panel: vi.fn(),
    copy: vi.fn(async () => true),
    signIn: vi.fn(),
    requestAccess: vi.fn(async () => true),
    preview: vi.fn(async () => 'data:image/svg+xml,<svg/>'),
    ...over,
  };
}

const click = (card: HTMLElement, label: string) =>
  (
    [...card.querySelectorAll('button')].find((b) => b.textContent === label) as HTMLButtonElement
  ).click();

describe('renderCard', () => {
  const ok: LinkCard = {
    state: 'ok',
    link,
    item,
    noun: 'Canvas',
    access: 'edit',
    latest: { who: 'Sam Rivera', what: 'edited it', at: Date.now() - 6 * 60_000 },
    comments: 4,
    people: ['Sam Rivera'],
    inCall: false,
  };

  it('shows the item: preview, title, access, who is here, the latest change and comments', async () => {
    const a = acts();
    const card = renderCard(ok, 'light', a);
    expect(card.querySelector('.title')?.textContent).toBe('Checkout Flow');
    expect(card.querySelector('.sub')?.textContent).toBe('Canvas · you can edit');
    expect(card.querySelector('.here')?.textContent).toBe('Sam here');
    expect(card.textContent).toContain('Sam Rivera edited it · 6m ago');
    expect(card.textContent).toContain('4 comments');
    await vi.waitFor(() =>
      expect(card.querySelector('.preview img')?.getAttribute('alt')).toBe(
        'Preview of Checkout Flow',
      ),
    );
    expect([...card.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Open',
      'In Side Panel',
      'Copy Link',
    ]);
    click(card, 'Open');
    click(card, 'In Side Panel');
    expect(a.open).toHaveBeenCalled();
    expect(a.panel).toHaveBeenCalled();
    click(card, 'Copy Link');
    await vi.waitFor(() => expect(card.textContent).toContain('Copied'));
  });

  it('falls back to the app’s mark when there is no preview', async () => {
    const card = renderCard(
      { ...ok, latest: null, comments: 0, people: [] },
      'dark',
      acts({ preview: vi.fn(async () => null) }),
    );
    await vi.waitFor(() => expect(card.querySelector('.preview .mark')).not.toBeNull());
    expect(card.querySelector('.here')).toBeNull();
    expect(card.textContent).toContain('Changed 1m ago');
  });

  it('offers Request Access on an item the person can’t open', async () => {
    const a = acts();
    const card = renderCard({ state: 'denied', link, noun: 'Canvas' }, 'light', a);
    expect(card.textContent).toContain('A canvas you can’t open yet');
    click(card, 'Request Access');
    await vi.waitFor(() => expect(card.textContent).toContain('Access Requested'));
    expect(a.requestAccess).toHaveBeenCalled();
  });

  it('offers Sign In when signed out, and degrades when the read failed or is loading', () => {
    const a = acts();
    const out = renderCard({ state: 'signed_out', link, noun: 'Canvas' }, 'light', a);
    click(out, 'Sign In');
    expect(a.signIn).toHaveBeenCalled();
    expect(renderCard({ state: 'failed', link }, 'light', a).textContent).toContain('didn’t load');
    expect(
      renderCard({ state: 'loading', link }, 'light', a).querySelector('[aria-busy]'),
    ).not.toBeNull();
  });
});

describe('hereWords', () => {
  it('names who is in the item', () => {
    expect(hereWords([], false)).toBeNull();
    expect(hereWords(['Sam Rivera'], false)).toBe('Sam here');
    expect(hereWords(['Sam', 'Priya'], false)).toBe('Sam and Priya here');
    expect(hereWords(['A', 'B', 'C'], false)).toBe('3 here');
    expect(hereWords(['Sam'], true)).toBe('Sam in a call');
    expect(hereWords(['A', 'B'], true)).toBe('2 in a call');
  });
});
