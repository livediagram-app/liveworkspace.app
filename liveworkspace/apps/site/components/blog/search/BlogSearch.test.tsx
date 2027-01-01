// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blogSearchIndex } from '@/lib/blog/search-index';

// The blog's search box (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"): on its list pages, and on a
// guide. The index is kept for the page's life, so each test takes the modules fresh.

const index = blogSearchIndex();
const loaded = () => vi.fn(async () => ({ ok: true, json: async () => index }));
let list: typeof import('./BlogSearch');
let guide: typeof import('./GuideSearch');

beforeEach(async () => {
  const react = await import('react');
  vi.resetModules();
  vi.doMock('react', () => react);
  list = await import('./BlogSearch');
  guide = await import('./GuideSearch');
  window.history.replaceState(null, '', '/blog');
});
afterEach(() => vi.unstubAllGlobals());

const page = () => (
  <list.BlogSearch>
    <list.BlogSearchField />
    <list.BlogSearchResults>
      <p>Latest Guides</p>
    </list.BlogSearchResults>
  </list.BlogSearch>
);
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Search the Blog' });
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const results = () => screen.findByRole('region', { name: 'Search results' });
const said = () => document.querySelector('[aria-live]')!.textContent;

describe('on a list page', () => {
  it('is in the page’s HTML and loads nothing until there is a search', () => {
    const fetch = loaded();
    vi.stubGlobal('fetch', fetch);
    expect(renderToStaticMarkup(page())).toContain('aria-label="Search the Blog"');
    render(page());
    fireEvent.focus(field());
    type('r');
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByText('Latest Guides')).toBeTruthy();
  });

  it('shows the guides found in the page’s place, the words marked, and says how many', async () => {
    vi.stubGlobal('fetch', loaded());
    render(page());
    type('retrospective');
    expect(said()).toBe('Searching…');
    const region = await results();
    expect(screen.queryByText('Latest Guides')).toBeNull();
    const links = within(region).getAllByRole('link');
    expect(links[0]!.getAttribute('href')).toBe('/blog/sprint-retrospective');
    expect(links[0]!.querySelector('mark')!.textContent).toBe('Retrospective');
    expect(said()).toBe(`${links.length} ${links.length === 1 ? 'guide' : 'guides'} found.`);
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(links[0]);
  });

  it('names the words a guide was found by when its card doesn’t show them', async () => {
    vi.stubGlobal('fetch', loaded());
    render(page());
    const entry = index[0]!;
    const word = entry.words.split(' ').find((w) => w.length > 9)!;
    type(word);
    const region = await results();
    expect(within(region).getAllByText(/In the guide:/)[0]!.textContent).toContain(word);
  });

  it('keeps the words in the address with one step of history, and follows Back', async () => {
    vi.stubGlobal('fetch', loaded());
    render(page());
    const before = window.history.length;
    type('ret');
    type('retro');
    expect(window.location.search).toBe('?q=retro');
    expect(window.history.length).toBe(before + 1);
    await results();
    act(() => window.history.back());
    await waitFor(() => expect(field().value).toBe(''));
    expect(screen.getByText('Latest Guides')).toBeTruthy();
  });

  it('opens on the search its address carries', async () => {
    window.history.replaceState(null, '', '/blog?q=okrs');
    vi.stubGlobal('fetch', loaded());
    render(page());
    await results();
    expect(field().value).toBe('okrs');
  });

  it('empties with Escape or the clear button, keeping focus', async () => {
    vi.stubGlobal('fetch', loaded());
    render(page());
    field().focus();
    type('retro');
    await results();
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(field().value).toBe('');
    expect(window.location.search).toBe('');
    expect(screen.getByText('Latest Guides')).toBeTruthy();
    type('retro');
    fireEvent.click(await screen.findByRole('button', { name: 'Clear Search' }));
    expect(field().value).toBe('');
    expect(document.activeElement).toBe(field());
  });

  it('says when nothing matches, with the ways back', async () => {
    vi.stubGlobal('fetch', loaded());
    render(page());
    type('zzqqxx');
    expect(await screen.findByRole('heading', { name: 'No guides match “zzqqxx”.' })).toBeTruthy();
    expect(said()).toBe('No guides match “zzqqxx”.');
    expect(screen.getByRole('link', { name: 'See All Guides' }).getAttribute('href')).toBe('/blog');
    const region = await results();
    fireEvent.click(within(region).getByRole('button', { name: 'Clear Search' }));
    expect(screen.getByText('Latest Guides')).toBeTruthy();
  });

  it('keeps the page’s guides when the index can’t load, and tries again', async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ ok: true, json: async () => index });
    vi.stubGlobal('fetch', fetch);
    render(page());
    type('retro');
    expect(await screen.findByText('Search didn’t load.')).toBeTruthy();
    expect(screen.getByText('Latest Guides')).toBeTruthy();
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('You’re offline.')).toBeTruthy();
    online.mockRestore();
    act(() => void window.dispatchEvent(new Event('online')));
    expect(await results()).toBeTruthy();
  });

  it('tries again when the connection came back before the index failed', async () => {
    let fail!: (why: Error) => void;
    const fetch = vi
      .fn()
      .mockReturnValueOnce(new Promise((_, reject) => (fail = reject)))
      .mockResolvedValue({ ok: true, json: async () => index });
    vi.stubGlobal('fetch', fetch);
    render(page());
    type('retro');
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    act(() => void window.dispatchEvent(new Event('online')));
    // The request it was already waiting on is the one that fails: once more, and no further.
    fail(new Error('the network changed'));
    expect(await results()).toBeTruthy();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('on a guide', () => {
  it('drops the first five under the field, with all of them on the front page', async () => {
    vi.stubGlobal('fetch', loaded());
    render(<guide.GuideSearch size="row" className="" />);
    type('plan');
    const region = await results();
    await within(region).findAllByRole('listitem');
    expect(within(region).getAllByRole('listitem')).toHaveLength(5);
    expect(
      within(region)
        .getByRole('link', { name: /^See All \d+ Guides$/ })
        .getAttribute('href'),
    ).toBe('/blog?q=plan');
    expect(window.location.search).toBe('');
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(within(region).getAllByRole('link')[0]);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(field().value).toBe('');
    expect(document.activeElement).toBe(field());
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('closes on a press outside and opens again on focus', async () => {
    vi.stubGlobal('fetch', loaded());
    render(<guide.GuideSearch size="lg" className="" />);
    type('retro');
    await results();
    fireEvent.pointerDown(document.body);
    fireEvent.mouseDown(document.body);
    await waitFor(() => expect(screen.queryByRole('region')).toBeNull());
    fireEvent.focus(field());
    expect(await results()).toBeTruthy();
  });

  it('closes when focus moves on past it, not while it moves inside', async () => {
    vi.stubGlobal('fetch', loaded());
    render(
      <>
        <guide.GuideSearch size="row" className="" />
        <button type="button">After</button>
      </>,
    );
    type('retro');
    const region = await results();
    const link = (await within(region).findAllByRole('link'))[0]!;
    act(() => field().focus());
    act(() => link.focus());
    expect(screen.queryByRole('region')).toBeTruthy();
    act(() => screen.getByRole('button', { name: 'After' }).focus());
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('says when nothing matches and when it can’t load', async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue({ ok: true, json: async () => index });
    vi.stubGlobal('fetch', fetch);
    render(<guide.GuideSearch size="lg" className="" />);
    type('zzqqxx');
    const region = await results();
    fireEvent.click(await within(region).findByRole('button', { name: 'Try Again' }));
    expect(await within(region).findByText('No guides match “zzqqxx”.')).toBeTruthy();
    expect(within(region).getByRole('link', { name: 'See All Guides' })).toBeTruthy();
  });
});
