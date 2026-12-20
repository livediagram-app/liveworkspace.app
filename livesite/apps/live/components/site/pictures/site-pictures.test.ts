// @vitest-environment jsdom
// A site's own pictures in the editor (site-model.md "Sections and nodes"): stored by picture address, never asked
// for bare by the canvas, fetched with the person's token.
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
    expect(fetchBlob).toHaveBeenCalledWith('me', 'a', { designId: 's' });
  });

  it('shows a web or data picture as it is, and none of its own without a person', async () => {
    await expect(pictures.shownPicture(null, 'https://x/b.jpg')).resolves.toBe('https://x/b.jpg');
    await expect(pictures.shownPicture(null, '/api/images/z?d=s')).resolves.toBeNull();
  });
});
