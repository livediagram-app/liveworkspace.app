// @vitest-environment jsdom
// A site's own pictures in the editor (site-model.md "Sections and nodes"): stored by picture address, never asked
// for bare by the canvas, fetched with the person's token.
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchBlob = vi.fn();
vi.mock('@/lib/api/images', () => ({
  apiFetchImageBlobUrl: (...a: unknown[]): unknown => fetchBlob(...a),
}));

const pictures = await import('./site-pictures');

beforeEach(() => fetchBlob.mockReset());

describe('site pictures', () => {
  it('stores a gallery picture as its address on the site, and reads it back', () => {
    const address = pictures.sitePictureAddress('img a', 'site1');
    expect(address).toBe('/api/images/img%20a?d=site1');
    expect(pictures.parseSitePicture(address)).toEqual({ imageId: 'img a', siteId: 'site1' });
    expect(pictures.parseSitePicture('https://example.com/a.jpg')).toBeNull();
    expect(pictures.parseSitePicture('data:image/png;base64,AA')).toBeNull();
  });

  it('holds the canvas’s own pictures back, and leaves every other picture as it is', () => {
    const html =
      '<figure><img src="/api/images/a?d=s" alt=""></figure><figure><img src="https://x/b.jpg" alt=""></figure>';
    expect(pictures.deferPictures(html)).toBe(
      '<figure><img data-ls-picture="/api/images/a?d=s" alt=""></figure><figure><img src="https://x/b.jpg" alt=""></figure>',
    );
  });

  it('fills a held-back picture with its copy fetched once with the person’s token', async () => {
    fetchBlob.mockResolvedValue('blob:one');
    const root = document.createElement('div');
    root.innerHTML = pictures.deferPictures(
      '<img src="/api/images/a?d=s"><img src="/api/images/a?d=s">',
    );
    pictures.fillPictures(root, 'me');
    await vi.waitFor(() =>
      expect([...root.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual([
        'blob:one',
        'blob:one',
      ]),
    );
    expect(fetchBlob).toHaveBeenCalledTimes(1);
    expect(fetchBlob).toHaveBeenCalledWith('me', 'a', { siteId: 's' });
  });

  it('shows a web or data picture as it is, and none of its own without a person', async () => {
    await expect(pictures.shownPicture(null, 'https://x/b.jpg')).resolves.toBe('https://x/b.jpg');
    await expect(pictures.shownPicture(null, '/api/images/z?d=s')).resolves.toBeNull();
  });

  it('knows a blob address from any other', () => {
    expect(pictures.isBlobUrl('blob:https://app/1')).toBe(true);
    for (const v of ['https://x/a.jpg', 'javascript:alert(1)', 'not a url', '', null, undefined])
      expect(pictures.isBlobUrl(v)).toBe(false);
  });

  it('fetches and shows only an address that parses as one of its own pictures, and only as a blob', async () => {
    const root = document.createElement('div');
    for (const bad of ['javascript:alert(1)', 'https://x/a.jpg', '/api/images/a/b?d=s'])
      root.insertAdjacentHTML('beforeend', `<img data-ls-picture="${bad}">`);
    pictures.fillPictures(root, 'me');
    await Promise.resolve();
    expect(fetchBlob).not.toHaveBeenCalled();
    expect([...root.querySelectorAll('img')].every((i) => !i.hasAttribute('src'))).toBe(true);

    fetchBlob.mockResolvedValue('https://evil/x.jpg');
    root.innerHTML = '<img data-ls-picture="/api/images/q?d=s">';
    pictures.fillPictures(root, 'me');
    await vi.waitFor(() => expect(fetchBlob).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 0));
    expect(root.querySelector('img')!.hasAttribute('src')).toBe(false);
  });

  it('fills nothing without a person', async () => {
    const root = document.createElement('div');
    root.innerHTML = '<img data-ls-picture="/api/images/none?d=s">';
    pictures.fillPictures(root, null);
    expect(fetchBlob).not.toHaveBeenCalled();
  });

  it('shows a Design panel thumbnail as a blob, and a web picture as it is', async () => {
    fetchBlob.mockResolvedValue('blob:thumb');
    const own = renderHook(() => pictures.useShownPicture('me', '/api/images/t?d=s'));
    await waitFor(() => expect(own.result.current).toBe('blob:thumb'));
    fetchBlob.mockResolvedValue('https://evil/x.jpg');
    const odd = renderHook(() => pictures.useShownPicture('me', '/api/images/u?d=s'));
    await waitFor(() => expect(fetchBlob).toHaveBeenCalledTimes(2));
    await new Promise((r) => setTimeout(r, 0));
    expect(odd.result.current).toBeNull();
    const web = renderHook(() => pictures.useShownPicture('me', 'https://x/b.jpg'));
    await waitFor(() => expect(web.result.current).toBe('https://x/b.jpg'));
    expect(renderHook(() => pictures.useShownPicture('me', undefined)).result.current).toBeNull();
  });
});

describe('a link’s share picture that can’t be loaded', () => {
  it('is left out with its frame, and no other picture is', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<figure><img data-share src="https://x/a.png"></figure><figure><img data-share src="https://x/b.png"></figure><a><span class="ls-lc-pic"><img data-share src="https://x/c.png"></span></a><figure><img src="https://x/d.png"></figure>';
    const imgs = [...root.querySelectorAll('img')];
    for (const [i, complete] of [true, false, false, false].entries())
      Object.defineProperty(imgs[i]!, 'complete', { value: complete });
    pictures.leaveOutBroken(root);
    for (const img of imgs.slice(2)) img.dispatchEvent(new Event('error'));
    expect(imgs.map((img) => img.parentElement!.style.display)).toEqual(['none', '', 'none', '']);
  });
});
