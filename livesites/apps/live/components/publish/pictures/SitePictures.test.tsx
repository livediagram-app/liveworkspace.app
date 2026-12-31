// @vitest-environment jsdom
// Site Pictures in the Publish panel (docs/specs/040-publishing/publishing.md "Site Pictures"): the two rows, each
// window's choices, who may change them, and a picture that is too small, the wrong shape or not uploaded.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPageSocialPicture, setSocialPicture, setFavicon } from '@livesites/design/site';
import type { PictureSize } from '@livesites/design/site';
import { liveStatus } from '../publish-testing';
import { HERO, LOGO, siteStore } from '@/components/site/pictures/picture-testing';

const h = vi.hoisted(() => ({
  store: null as unknown as ReturnType<
    typeof import('@/components/site/pictures/picture-testing').siteStore
  >,
  canEdit: true,
  sizes: {} as Record<string, { width: number; height: number } | null>,
  upload: vi.fn(),
  crop: vi.fn<typeof import('@/components/site/pictures/picture-file').cropPictureFile>(),
  pickerProps: null as null | { onSelect: (i: unknown) => void; onClose: () => void },
}));

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ selfParticipant: { id: 'user-1' }, siteId: 'site-1' }),
}));
vi.mock('@/components/site/useSite', () => ({
  useSite: () => ({ site: h.store.use(), canEdit: h.canEdit, commit: h.store.commit }),
}));
vi.mock('@/hooks/ui/useImageGallery', async () => {
  const { useState } = await import('react');
  return {
    useImageGallery: () => {
      const [gallery, setGallery] = useState<unknown[] | null>([]);
      return { gallery, setGallery };
    },
  };
});
vi.mock('@/components/site/pictures/site-pictures', async (original) => ({
  ...(await original<typeof import('@/components/site/pictures/site-pictures')>()),
  useShownPicture: (_o: string, src?: string) => (src ? `blob:${src}` : null),
  shownPicture: async (_o: string, src: string) => `blob:${src}`,
}));
vi.mock('@/components/site/pictures/picture-file', () => ({
  measurePicture: async (url: string) => h.sizes[url] ?? null,
  cropPictureFile: h.crop,
}));
vi.mock('@/lib/upload-image', async (original) => ({
  ...(await original<typeof import('@/lib/upload-image')>()),
  addImageFileForSite: h.upload,
}));
vi.mock('@/components/site/pictures/SettingImagePicker', () => ({
  SettingImagePicker: (props: NonNullable<typeof h.pickerProps>) => {
    h.pickerProps = props;
    return <div role="dialog" aria-label="Image" />;
  },
}));

const { SitePictures } = await import('./SitePictures');
const { ImageUploadError } = await import('@/lib/upload-image');

const settings = () => h.store.get().settings;
const show = () => render(<SitePictures status={liveStatus()} />);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const fileOf = (name: string, size: PictureSize | null, type = 'image/png') => {
  h.sizes[`blob:${name}`] = size;
  return new File(['x'], name, { type });
};
/** Chooses a file in the open window's Upload a Picture or Replace. */
async function choose(file: File) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
}

beforeEach(() => {
  h.store = siteStore();
  h.canEdit = true;
  h.sizes = {
    [`blob:${HERO}`]: { width: 1600, height: 900 },
    [`blob:${LOGO}`]: { width: 400, height: 400 },
  };
  h.pickerProps = null;
  h.upload.mockReset();
  h.upload.mockImplementation(async (_o: string, _s: string, file: File) => ({
    image: {
      id: `up-${file.name}`,
      originalName: file.name,
      width: 512,
      height: 512,
      byteSize: 24_576,
    },
  }));
  h.crop.mockReset();
  h.crop.mockImplementation(async () => new File(['c'], 'cut.png', { type: 'image/png' }));
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: (f: File) => `blob:${f.name}`,
      revokeObjectURL: vi.fn(),
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the rows', () => {
  it('say what each is now, with a button each', () => {
    show();
    const card = screen.getByRole('region', { name: 'Site Pictures' });
    expect(within(card).getByText('Automatic, the site’s initial')).toBeTruthy();
    expect(within(card).getByText('None, links show words only')).toBeTruthy();
    expect(card.querySelector('[data-social-thumb="none"]')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Change Favicon' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Choose Social Picture' })).toBeTruthy();
  });

  it('name a picture of the site’s, an uploaded one, and the pages with their own', () => {
    const [home, menu] = h.store.get().pages;
    let site = setFavicon(h.store.get(), LOGO);
    site = setSocialPicture(site, '/api/images/up?d=site-1');
    h.store.set(site);
    show();
    expect(screen.getByText('Your Logo')).toBeTruthy();
    expect(screen.getByText('Uploaded')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Change Social Picture' })).toBeTruthy();
    act(() => h.store.commit((s) => setPageSocialPicture(s, menu!.id, HERO)));
    expect(screen.getByText(`${menu!.title} has its own`)).toBeTruthy();
    act(() => h.store.commit((s) => setPageSocialPicture(s, home!.id, HERO)));
    expect(screen.getByText('2 pages have their own')).toBeTruthy();
  });

  it('have no buttons for someone who may not change the site', () => {
    h.canEdit = false;
    show();
    expect(screen.getByText('Favicon')).toBeTruthy();
    expect(screen.getByText('Social Picture')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('the Favicon window', () => {
  it('previews two browser tabs, light and dark, with the site’s name', async () => {
    show();
    press('Change Favicon');
    const window = await screen.findByRole('dialog', { name: 'Favicon' });
    expect(within(window).getByText('In the browser tab, from the next publish')).toBeTruthy();
    const tabs = [...window.querySelectorAll('[data-tab-preview]')];
    expect(tabs.map((t) => t.getAttribute('data-tab-preview'))).toEqual(['Light', 'Dark']);
    for (const t of tabs) expect(t.textContent).toContain('Harbour & Hearth');
  });

  it('takes one of the site’s pictures, and goes back to the automatic one', async () => {
    show();
    press('Change Favicon');
    const logo = await screen.findByRole('button', { name: 'Your Logo' });
    expect(logo.getAttribute('aria-pressed')).toBe('false');
    await act(async () => void fireEvent.click(logo));
    expect(settings().favicon).toBe(LOGO);
    expect(screen.getByRole('button', { name: 'Your Logo' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    press('Automatic, the Site’s Initial');
    expect(settings().favicon).toBeUndefined();
    expect(h.upload).not.toHaveBeenCalled();
  });

  it('uploads a square file and shows its name and size, with Replace', async () => {
    show();
    press('Change Favicon');
    await screen.findByRole('dialog', { name: 'Favicon' });
    await choose(fileOf('icon.png', { width: 512, height: 512 }));
    expect(settings().favicon).toBe('/api/images/up-icon.png?d=site-1');
    expect(screen.getByText('icon.png')).toBeTruthy();
    expect(screen.getByText('512 by 512 · 24 KB')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Replace' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^All 1/ })).toBeTruthy();
  });

  it('refuses a small one, naming both sizes, uploads nothing and changes nothing', async () => {
    h.store.set(setFavicon(h.store.get(), LOGO));
    show();
    press('Change Favicon');
    await screen.findByRole('dialog', { name: 'Favicon' });
    await choose(fileOf('logo-old.png', { width: 48, height: 48 }));
    const note = await screen.findByRole('alert');
    expect(note.textContent).toContain('logo-old.png is too small');
    expect(note.textContent).toContain(
      'It is 48 by 48. A favicon needs 180 by 180 or more, or it blurs. Yours hasn’t changed.',
    );
    expect(h.upload).not.toHaveBeenCalled();
    expect(settings().favicon).toBe(LOGO);
    fireEvent.click(within(note).getByRole('button', { name: 'Choose Another' }));
    expect(await screen.findByRole('dialog', { name: 'Image' })).toBeTruthy();
    // A pick from the gallery goes the same way, and the window comes back.
    await act(async () => h.pickerProps!.onSelect({ id: 'g1', width: 600, height: 600 }));
    expect(settings().favicon).toBe('/api/images/g1?d=site-1');
    expect(screen.getByRole('dialog', { name: 'Favicon' })).toBeTruthy();
  });

  it('offers a crop for another shape, and uploads only the crop', async () => {
    show();
    press('Change Favicon');
    await screen.findByRole('dialog', { name: 'Favicon' });
    await choose(fileOf('shop.jpg', { width: 1600, height: 900 }, 'image/jpeg'));
    const stage = await screen.findByRole('group', { name: 'Crop shop.jpg' });
    expect(h.upload).not.toHaveBeenCalled();
    expect(settings().favicon).toBeUndefined();
    // Moved all the way to the picture's left edge.
    for (let i = 0; i < 20; i++) fireEvent.keyDown(stage, { key: 'ArrowLeft', shiftKey: true });
    await act(async () => press('Use This Crop'));
    const [url, part, kind, name] = h.crop.mock.calls[0]!;
    expect([url, kind, name]).toEqual(['blob:shop.jpg', 'favicon', 'shop.jpg']);
    expect(part.x).toBeCloseTo(0);
    expect(part.width).toBeCloseTo(part.height);
    expect(h.upload.mock.calls.map((c) => (c[2] as File).name)).toEqual(['cut.png']);
    expect(settings().favicon).toBe('/api/images/up-cut.png?d=site-1');
    expect(screen.queryByRole('group', { name: 'Crop shop.jpg' })).toBeNull();
  });

  it('puts the crop away with Cancel, and keeps it when its upload fails', async () => {
    show();
    press('Change Favicon');
    await screen.findByRole('dialog', { name: 'Favicon' });
    const wide = fileOf('shop.jpg', { width: 1600, height: 900 }, 'image/jpeg');
    await choose(wide);
    h.upload.mockRejectedValueOnce(new ImageUploadError('Your image gallery is full.'));
    await act(async () => press('Use This Crop'));
    expect(screen.getByRole('alert').textContent).toContain('Your image gallery is full.');
    expect(screen.getByRole('group', { name: 'Crop shop.jpg' })).toBeTruthy();
    press('Cancel');
    expect(screen.queryByRole('group', { name: 'Crop shop.jpg' })).toBeNull();
    expect(settings().favicon).toBeUndefined();
  });

  it('says why an upload was refused, an SVG among them, with nothing changed', async () => {
    h.upload.mockRejectedValue(new ImageUploadError('Unsupported file type.'));
    show();
    press('Change Favicon');
    await screen.findByRole('dialog', { name: 'Favicon' });
    // Never measured or drawn as an SVG: the upload's own check answers first.
    await choose(fileOf('mark.svg', { width: 512, height: 512 }, 'image/svg+xml'));
    expect((await screen.findByRole('alert')).textContent).toContain('Unsupported file type.');
    expect(settings().favicon).toBeUndefined();
  });

  it('drops an upload that lands after the window has closed', async () => {
    let land = (_: unknown) => {};
    h.upload.mockImplementation(() => new Promise((r) => (land = r)));
    show();
    press('Change Favicon');
    await screen.findByRole('dialog', { name: 'Favicon' });
    await choose(fileOf('icon.png', { width: 512, height: 512 }));
    expect(screen.getByRole('button', { name: 'Uploading' }).getAttribute('aria-busy')).toBe(
      'true',
    );
    press('Close Favicon');
    await act(async () => land({ image: { id: 'late', width: 512, height: 512 } }));
    expect(settings().favicon).toBeUndefined();
  });
});

describe('the Social Picture window', () => {
  it('previews the shared link’s card and takes a picture, then none', async () => {
    h.sizes[`blob:${HERO}`] = { width: 1200, height: 630 };
    show();
    press('Choose Social Picture');
    const window = await screen.findByRole('dialog', { name: 'Social Picture' });
    const card = window.querySelector('[data-social-card]')!;
    expect(card.textContent).toContain('livesites.app');
    expect(card.textContent).toContain('Harbour & Hearth');
    // The home page's own description, as the build writes it.
    expect(card.textContent).toContain(h.store.get().pages[0]!.seo!.description);
    expect(card.textContent).toContain('Links show words only');
    expect(screen.queryByRole('button', { name: 'Use No Picture' })).toBeNull();
    await act(async () => press('Loaves'));
    expect(settings().socialImage).toBe(HERO);
    expect(card.querySelector('img')!.getAttribute('src')).toBe(`blob:${HERO}`);
    press('Use No Picture');
    expect(settings().socialImage).toBeUndefined();
  });

  it('lists the pages with their own, and Change sets that page’s alone', async () => {
    const menu = h.store.get().pages[1]!;
    h.store.set(setPageSocialPicture(h.store.get(), menu.id, HERO));
    show();
    press('Choose Social Picture');
    const list = await screen.findByRole('list', { name: 'Pages With Their Own' });
    expect(within(list).getByText(menu.title)).toBeTruthy();
    const rest = h.store.get().pages.length - 1;
    expect(screen.getByText(new RegExp(`^The other ${rest} pages use the site’s`))).toBeTruthy();
    press(`Change ${menu.title}’s Social Picture`);
    await act(async () => h.pickerProps!.onSelect({ id: 'g2', width: 1200, height: 630 }));
    expect(h.store.get().pages[1]!.seo?.image).toBe('/api/images/g2?d=site-1');
    expect(settings().socialImage).toBeUndefined();
  });

  it('says a picture that cannot be read could not be, and refuses one under 600 by 315', async () => {
    h.sizes[`blob:${HERO}`] = null;
    show();
    press('Choose Social Picture');
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Loaves' })));
    expect(screen.getByRole('alert').textContent).toContain('couldn’t be read');
    await act(async () => press('Your Logo'));
    expect(screen.getByRole('alert').textContent).toContain(
      'It is 400 by 400. A social picture needs 600 by 315 or more',
    );
    expect(settings().socialImage).toBeUndefined();
  });
});
