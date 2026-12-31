// @vitest-environment jsdom
// A page's own social picture in its Page Settings (docs/specs/040-publishing/publishing.md "Site Pictures").
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPageSocialPicture, setSocialPicture } from '@livesites/design/site';
import { HERO, LOGO, siteStore } from '../pictures/picture-testing';

const h = vi.hoisted(() => ({
  offline: false,
  onSelect: null as null | ((i: unknown) => void),
  onClose: null as null | (() => void),
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/offline/offline-store', () => ({ isOfflineIdSync: () => h.offline }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ selfParticipant: { id: 'user-1' }, siteId: 'site-1' }),
}));
vi.mock('../pictures/site-pictures', async (original) => ({
  ...(await original<typeof import('../pictures/site-pictures')>()),
  useShownPicture: (_o: string, src?: string) => (src ? `blob:${src}` : null),
  shownPicture: async (_o: string, src: string) => `blob:${src}`,
}));
vi.mock('../pictures/SettingImagePicker', () => ({
  SettingImagePicker: (p: { onSelect: (i: unknown) => void; onClose: () => void }) => {
    h.onSelect = p.onSelect;
    h.onClose = p.onClose;
    return <div role="dialog" aria-label="Image" />;
  },
}));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));

const { PageSettingsPopover } = await import('./PageSettingsPopover');

let store = siteStore();
const onClose = vi.fn();
function Settings({ anchor }: { anchor: HTMLElement }) {
  const site = store.use();
  return (
    <PageSettingsPopover
      site={site}
      page={site.pages[1]!}
      anchor={anchor}
      commit={store.commit}
      onClose={onClose}
    />
  );
}
const show = () => {
  const anchor = document.body.appendChild(document.createElement('button'));
  render(<Settings anchor={anchor} />);
};
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const own = () => store.get().pages[1]!.seo?.image;

beforeEach(() => {
  store = siteStore();
  h.offline = false;
  onClose.mockClear();
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe("a page's social picture", () => {
  it('shows the site’s with none of its own, and takes its own', async () => {
    const { title } = store.get().pages[1]!;
    show();
    expect(screen.getByText(`Shared links to ${title} show words only.`)).toBeTruthy();
    act(() => store.commit((s) => setSocialPicture(s, HERO)));
    expect(screen.getByText(`Shared links to ${title} show the site’s picture.`)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Use the Site’s' })).toBeNull();
    press('Choose Its Own');
    await act(async () => h.onSelect!({ id: 'g1', width: 1200, height: 630 }));
    expect(own()).toBe('/api/images/g1?d=site-1');
    expect(store.get().settings.socialImage).toBe(HERO);
    expect(screen.getByText(`Shared links to ${title} show this picture.`)).toBeTruthy();
    press('Use the Site’s');
    expect(own()).toBeUndefined();
  });

  it('stays open while the image picker is over it', () => {
    store.set(setPageSocialPicture(store.get(), store.get().pages[1]!.id, LOGO));
    show();
    press('Change');
    fireEvent.pointerDown(document.body);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    act(() => h.onClose!());
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('refuses a small one and crops another shape, in place', async () => {
    show();
    press('Choose Its Own');
    await act(async () =>
      h.onSelect!({ id: 'g1', width: 300, height: 200, originalName: 'tiny.png' }),
    );
    expect(screen.getByRole('alert').textContent).toContain('tiny.png is too small');
    press('Choose Its Own');
    await act(async () =>
      h.onSelect!({ id: 'g2', width: 1600, height: 1600, originalName: 'big.png' }),
    );
    expect(await screen.findByRole('group', { name: 'Crop big.png' })).toBeTruthy();
    expect(own()).toBeUndefined();
  });

  it('waits for Sync Site on an Offline site', () => {
    h.offline = true;
    show();
    expect(
      screen.getByText('Sync this site to choose a picture for its shared links.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Choose Its Own' })).toBeNull();
  });
});
