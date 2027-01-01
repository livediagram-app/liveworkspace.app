// @vitest-environment jsdom
// A picture's switch and its video's and embed's settings (docs/specs/030-site/video-and-embeds.md "In the editor").
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSiteTheme, type NodeProps, type Site } from '@livesites/design/site';
import { IndexError } from '@liveworkspace/index-client';
import type { PropEditor } from '../SiteDesignPanel';
import { setSiteEditor, siteEditorState } from '../site-editor-store';
import { MediaControls, MediaSwitch } from './MediaControls';
import { showAllTabs, stopSharing } from './media-edits';

vi.mock('./media-edits', async (original) => ({
  ...(await original<typeof import('./media-edits')>()),
  showAllTabs: vi.fn(),
  stopSharing: vi.fn(),
}));

const site: Site = {
  v: 1,
  settings: { name: 'x' },
  theme: defaultSiteTheme(),
  pages: [],
  sections: [],
};
const editor = (props: NodeProps, set = vi.fn()): PropEditor => ({
  node: { id: 'pic', type: 'image', props },
  props,
  bp: 'desktop',
  overridden: new Set(),
  set,
  reset: vi.fn(),
  site,
  live: { set: vi.fn(), end: vi.fn(), cancel: vi.fn() },
});
const video = { url: 'https://vimeo.com/76979871', title: 'The Trailer', length: 134 };
const web = { kind: 'web', url: 'https://tablebell.example.com/', title: 'Book a Table' } as const;
const file = {
  kind: 'file',
  app: 'liveplanner',
  itemId: 'p',
  code: 'SITECODE',
  title: 'Plan',
} as const;

afterEach(() => {
  cleanup();
  setSiteEditor({ mediaFor: null, selection: null });
});

describe('the switch', () => {
  it('asks for a video with none, and brings back one it held', () => {
    setSiteEditor({ selection: { sectionId: 's', nodeId: 'pic' } });
    const set = vi.fn();
    const { rerender } = render(<MediaSwitch base={editor({ art: 'sun' }, set)} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Video' }));
    expect(set).not.toHaveBeenCalled();
    expect(siteEditorState().mediaFor).toMatchObject({
      sectionId: 's',
      nodeId: 'pic',
      mode: 'video',
    });
    rerender(<MediaSwitch base={editor({ art: 'sun', video }, set)} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Video' }));
    expect(set).toHaveBeenCalledWith({ media: 'video' });
  });

  it('goes back to the picture and keeps the rest', () => {
    const set = vi.fn();
    render(<MediaSwitch base={editor({ media: 'video', video }, set)} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Picture' }));
    expect(set).toHaveBeenCalledWith({ media: undefined });
  });
});

describe('a video’s settings', () => {
  it('say what it is and where it plays, and change it', () => {
    const set = vi.fn();
    const e = editor({ media: 'video', video }, set);
    render(<MediaControls editor={e} base={e} />);
    expect(screen.getByText('Vimeo · 2:14')).toBeTruthy();
    expect(screen.getByText(/On a free address it opens in a new tab/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Opens Large' }));
    expect(set).toHaveBeenCalledWith({ video: { ...video, large: true } });
    const title = screen.getByLabelText('Title');
    fireEvent.change(title, { target: { value: 'New' } });
    fireEvent.blur(title);
    expect(set).toHaveBeenLastCalledWith({ video: { ...video, title: 'New' } });
  });

  it('refuse a time that is none', () => {
    const set = vi.fn();
    const e = editor({ media: 'video', video }, set);
    render(<MediaControls editor={e} base={e} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start, Captions and Length' }));
    const start = screen.getByLabelText('Starts At');
    fireEvent.change(start, { target: { value: 'soon' } });
    fireEvent.blur(start);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(set).not.toHaveBeenCalled();
    fireEvent.change(start, { target: { value: '1:05' } });
    fireEvent.blur(start);
    expect(set).toHaveBeenCalledWith({ video: { ...video, start: 65 } });
  });
});

describe('an embed’s settings', () => {
  it('say an outside website may set cookies', () => {
    const e = editor({ media: 'embed', embed: web });
    render(<MediaControls editor={e} base={e} />);
    expect(screen.getByText(/may set its own cookies/)).toBeTruthy();
    expect(screen.queryByText('Stop Sharing')).toBeNull();
    const loads = screen.getByRole('radiogroup', { name: 'Loads' });
    expect(
      within(loads).getByRole('radio', { name: 'When Pressed' }).getAttribute('aria-checked'),
    ).toBe('true');
  });

  it('say anyone can see a file, with Stop Sharing', () => {
    const e = editor({ media: 'embed', embed: file });
    render(<MediaControls editor={e} base={e} />);
    expect(screen.getByText('Anyone who visits the site can see this file.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Stop Sharing' })).toBeTruthy();
    const loads = screen.getByRole('radiogroup', { name: 'Loads' });
    expect(
      within(loads).getByRole('radio', { name: 'As It Nears' }).getAttribute('aria-checked'),
    ).toBe('true');
  });

  it('offer to choose again a file that isn’t shared any more', () => {
    const e = editor({ media: 'embed', embed: { ...file, code: '' } });
    render(<MediaControls editor={e} base={e} />);
    expect(screen.getByText(/isn't shared any more/)).toBeTruthy();
    expect(screen.queryByText('Stop Sharing')).toBeNull();
  });

  it('stop sharing at once, and say who to ask when the person may not', async () => {
    const set = vi.fn();
    const e = editor({ media: 'embed', embed: file }, set);
    render(<MediaControls editor={e} base={e} />);
    vi.mocked(stopSharing).mockResolvedValueOnce({ ...file, code: '' });
    fireEvent.click(screen.getByRole('button', { name: 'Stop Sharing' }));
    await vi.waitFor(() => expect(set).toHaveBeenCalledWith({ embed: { ...file, code: '' } }));
    vi.mocked(stopSharing).mockRejectedValueOnce(new IndexError(403, 'forbidden'));
    fireEvent.click(screen.getByRole('button', { name: 'Stop Sharing' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Ask someone who can share/);
  });

  it('open a file to every tab by its link, and pick one in its own list', async () => {
    setSiteEditor({ selection: { sectionId: 's', nodeId: 'pic' } });
    const set = vi.fn();
    const one = { ...file, tab: { id: 't', name: 'Board' } };
    const e = editor({ media: 'embed', embed: one }, set);
    render(<MediaControls editor={e} base={e} />);
    vi.mocked(showAllTabs).mockResolvedValueOnce(file);
    fireEvent.click(screen.getByRole('radio', { name: 'All Tabs' }));
    await vi.waitFor(() => expect(set).toHaveBeenCalledWith({ embed: file }));
    fireEvent.click(screen.getByRole('radio', { name: 'This Tab Only' }));
    expect(siteEditorState().mediaFor).toMatchObject({ mode: 'embed' });
  });

  it('change a website’s button, how it loads, its bar, its picture and what it is', () => {
    const set = vi.fn();
    const e = editor({ media: 'embed', embed: web }, set);
    render(<MediaControls editor={e} base={e} />);
    const button = screen.getByLabelText('Button');
    fireEvent.change(button, { target: { value: 'Reserve' } });
    fireEvent.keyDown(button, { key: 'Escape' });
    expect((button as HTMLInputElement).value).toBe('');
    fireEvent.change(button, { target: { value: 'Reserve' } });
    fireEvent.blur(button);
    expect(set).toHaveBeenLastCalledWith({ embed: { ...web, button: 'Reserve' } });
    fireEvent.click(screen.getByRole('radio', { name: 'As It Nears' }));
    expect(set).toHaveBeenLastCalledWith({ embed: { ...web, load: 'near' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Name and Open Link' }));
    expect(set).toHaveBeenLastCalledWith({ embed: { ...web, bar: false } });
    fireEvent.click(screen.getByRole('radio', { name: 'My Own' }));
    expect(set).toHaveBeenLastCalledWith({ embed: { ...web, own: true } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(set).toHaveBeenLastCalledWith({ media: undefined, embed: undefined });
  });
});

describe('a link card and one with nothing yet', () => {
  it('say why it opens in a new tab', () => {
    const e = editor({ media: 'embed', embed: { kind: 'card', url: 'https://bank.example/' } });
    render(<MediaControls editor={e} base={e} />);
    expect(screen.getByText(/be shown inside another site/)).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: 'Loads' })).toBeNull();
  });

  it('ask for one, and say what shows until then', () => {
    setSiteEditor({ selection: { sectionId: 's', nodeId: 'pic' } });
    const e = editor({ media: 'embed' });
    render(<MediaControls editor={e} base={e} />);
    expect(screen.getByText(/Until then the published page shows the picture/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add an Embed' }));
    expect(siteEditorState().mediaFor).toMatchObject({ mode: 'embed', nodeId: 'pic' });
  });
});

describe('a video file’s settings', () => {
  it('take a WebVTT captions link, and nothing that isn’t https', () => {
    const set = vi.fn();
    const own = { url: 'https://cdn.example.com/a.mp4', title: 'A' };
    const e = editor({ media: 'video', video: own }, set);
    render(<MediaControls editor={e} base={e} />);
    expect(screen.getByText(/plays on every address/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start, Captions and Length' }));
    const captions = screen.getByLabelText('Captions File (WebVTT)');
    fireEvent.change(captions, { target: { value: 'http://cdn.example.com/a.vtt' } });
    fireEvent.blur(captions);
    expect(set).not.toHaveBeenCalled();
    fireEvent.change(captions, { target: { value: 'https://cdn.example.com/a.vtt' } });
    fireEvent.blur(captions);
    expect(set).toHaveBeenCalledWith({
      video: { ...own, captions: 'https://cdn.example.com/a.vtt' },
    });
  });
});
