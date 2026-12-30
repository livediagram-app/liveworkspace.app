import { describe, expect, it } from 'vitest';
import { editorHref, previewHref, previewRouteFromPath, previewWindowName } from './preview-path';
import { isEditorPath, siteIdFromPath } from './legacy-editor-path';

describe('the Preview addresses', () => {
  it('reads the page route a Preview address shows', () => {
    expect(previewRouteFromPath('/site/abc/preview')).toBe('/');
    expect(previewRouteFromPath('/site/abc/preview/')).toBe('/');
    expect(previewRouteFromPath('/site/abc/preview/menu')).toBe('/menu');
    expect(previewRouteFromPath('/site/abc/preview/journal/first-post/')).toBe(
      '/journal/first-post',
    );
    expect(previewRouteFromPath('/site/abc/preview/caf%C3%A9')).toBe('/café');
  });

  it('is no Preview for the editor or another address', () => {
    expect(previewRouteFromPath('/site/abc')).toBeNull();
    expect(previewRouteFromPath('/site/abc/previews')).toBeNull();
    expect(previewRouteFromPath('/site/preview')).toBeNull();
    expect(previewRouteFromPath('/explorer')).toBeNull();
  });

  it('writes a page route as its Preview address, and back', () => {
    expect(previewHref('abc')).toBe('/site/abc/preview');
    expect(previewHref('abc', '/')).toBe('/site/abc/preview');
    expect(previewHref('abc', '/menu')).toBe('/site/abc/preview/menu');
    expect(previewHref('abc', '/café')).toBe('/site/abc/preview/caf%C3%A9');
    expect(previewRouteFromPath(previewHref('abc', '/journal/one'))).toBe('/journal/one');
  });

  it('is an editor path naming the same site, so the editor loads it as it loads the site', () => {
    expect(isEditorPath('/site/abc/preview/menu')).toBe(true);
    expect(siteIdFromPath('/site/abc/preview/menu').id).toBe('abc');
    expect(editorHref('abc')).toBe('/site/abc');
  });

  it('names one tab per site', () => {
    expect(previewWindowName('abc-1')).toBe('livesites-preview-abc-1');
    expect(previewWindowName('a/b c')).toBe('livesites-preview-abc');
  });
});
