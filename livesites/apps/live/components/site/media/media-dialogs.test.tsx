// @vitest-environment jsdom
// Add a Video and Add an Embed (docs/specs/030-site/video-and-embeds.md "In the editor"): what was found is shown before
// it is added, a refusal is in plain words, and a file is made the site's to show only by someone who may share it.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SiteMediaFound } from '@livesites/api-schema';
import { IndexError } from '@liveworkspace/index-client';
import { AddEmbedDialog, FILE_LINE } from './AddEmbedDialog';
import { AddVideoDialog } from './AddVideoDialog';

const found = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/site-media', () => ({ apiSiteMedia: found }));
const index = vi.hoisted(() => ({
  createShareLink: vi.fn(),
  resolveShare: vi.fn(),
  getItem: vi.fn(),
}));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));
vi.mock('@liveworkspace/workbench/components/live-embed/choose-live-embed', () => ({
  choiceOf: async (item: { id: string; app: string; title: string }) => ({
    liveItem: { app: item.app, itemId: item.id },
    liveName: item.title,
  }),
}));

const answer = (f: SiteMediaFound) => found.mockResolvedValue({ found: f });
const type = (value: string) =>
  fireEvent.change(screen.getByRole('textbox'), { target: { value } });
const video = () => {
  const onAdd = vi.fn();
  render(<AddVideoDialog ownerId="user_a" props={{}} onAdd={onAdd} onClose={() => {}} />);
  return onAdd;
};
const embed = () => {
  const onAdd = vi.fn();
  render(
    <AddEmbedDialog ownerId="user_a" siteId="site-1" props={{}} onAdd={onAdd} onClose={() => {}} />,
  );
  return onAdd;
};

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('Add a Video', () => {
  it('shows what the link is, then adds it', async () => {
    answer({
      kind: 'video',
      provider: 'vimeo',
      video: { url: 'https://vimeo.com/76979871', title: 'The Trailer', length: 134 },
    });
    const onAdd = video();
    const add = screen.getByRole('button', { name: 'Add Video' });
    expect(add).toHaveProperty('disabled', true);
    type('https://vimeo.com/76979871');
    expect(await screen.findByText('The Trailer')).toBeTruthy();
    expect(screen.getByText('Vimeo · 2:14')).toBeTruthy();
    fireEvent.click(add);
    expect(onAdd).toHaveBeenCalledWith({
      media: 'video',
      video: { url: 'https://vimeo.com/76979871', title: 'The Trailer', length: 134 },
    });
  });

  it('refuses anything that is no video, in words', async () => {
    answer({ kind: 'website', page: { url: 'https://a.example.com/' }, domain: 'a.example.com' });
    const onAdd = video();
    type('https://a.example.com/');
    expect(await screen.findByText(/That isn't a video link/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add Video' })).toHaveProperty('disabled', true);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('says one has gone and won’t add it', async () => {
    answer({
      kind: 'video',
      provider: 'youtube',
      video: { url: 'https://youtu.be/x' },
      gone: true,
    });
    video();
    type('https://youtu.be/x');
    expect(await screen.findByText("This video isn't available")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add Video' })).toHaveProperty('disabled', true);
  });
});

describe('Add an Embed', () => {
  it('says a website works inside the page, and that it may set cookies', async () => {
    answer({
      kind: 'website',
      page: { url: 'https://tablebell.example.com/', title: 'Book a Table' },
      domain: 'tablebell.example.com',
    });
    const onAdd = embed();
    type('https://tablebell.example.com/');
    expect(await screen.findByText(/tablebell.example.com works inside your page/)).toBeTruthy();
    expect(screen.getByText(/may set its own cookies/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Embed' }));
    expect(onAdd).toHaveBeenCalledWith({
      media: 'embed',
      embed: { kind: 'web', url: 'https://tablebell.example.com/', title: 'Book a Table' },
    });
  });

  it('offers a link card for one that refuses', async () => {
    answer({
      kind: 'website',
      page: { url: 'https://shut.example.com/', title: 'Shut' },
      domain: 'shut.example.com',
      refuses: true,
    });
    const onAdd = embed();
    type('https://shut.example.com/');
    expect(await screen.findByText(/doesn't let other sites show it/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Link Card' }));
    expect(onAdd).toHaveBeenCalledWith({
      media: 'embed',
      embed: { kind: 'card', url: 'https://shut.example.com/', title: 'Shut' },
    });
  });

  it('adds a pasted file on a site link of its own, never the one pasted', async () => {
    answer({ kind: 'file', app: 'liveplanner', code: 'EDITCODE' });
    index.resolveShare.mockResolvedValue({
      item: { id: 'plan-1', app: 'liveplanner', title: 'Launch Plan' },
    });
    index.createShareLink.mockResolvedValue({ link: { code: 'SITECODE' } });
    const onAdd = embed();
    type('https://www.liveplanner.app/project/shared?s=EDITCODE');
    expect(await screen.findByText(FILE_LINE)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Embed' }));
    await waitFor(() => expect(onAdd).toHaveBeenCalled());
    expect(index.createShareLink).toHaveBeenCalledWith('plan-1', { siteId: 'site-1' });
    expect(onAdd.mock.calls[0]![0]).toMatchObject({
      embed: { kind: 'file', app: 'liveplanner', itemId: 'plan-1', code: 'SITECODE' },
    });
    expect(JSON.stringify(onAdd.mock.calls)).not.toContain('EDITCODE');
  });

  it('tells someone who may not share it who to ask', async () => {
    answer({ kind: 'file', app: 'liveplanner', itemId: 'plan-1' });
    index.getItem.mockResolvedValue({ item: { id: 'plan-1', app: 'liveplanner', title: 'Plan' } });
    index.createShareLink.mockRejectedValue(new IndexError(403, 'forbidden'));
    const onAdd = embed();
    type('https://www.liveplanner.app/project/plan-1');
    await screen.findByText(FILE_LINE);
    fireEvent.click(screen.getByRole('button', { name: 'Add Embed' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Ask someone who can share this file',
    );
    expect(onAdd).not.toHaveBeenCalled();
  });
});
