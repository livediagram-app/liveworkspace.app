import { describe, expect, it } from 'vitest';
import { previewLinkAction } from './preview-links';

describe('previewLinkAction', () => {
  it('opens a page of the site inside the preview', () => {
    expect(previewLinkAction('/site/abc/preview/menu')).toEqual({ kind: 'page', route: '/menu' });
    expect(previewLinkAction('/site/abc/preview')).toEqual({ kind: 'page', route: '/' });
  });

  it('takes a route the published site writes as a page of the preview too', () => {
    expect(previewLinkAction('/journal/first-post')).toEqual({
      kind: 'page',
      route: '/journal/first-post',
    });
    expect(previewLinkAction('/menu/?x=1#top')).toEqual({ kind: 'page', route: '/menu' });
    expect(previewLinkAction('/')).toEqual({ kind: 'page', route: '/' });
  });

  it('scrolls to a section', () => {
    expect(previewLinkAction('#s-abc')).toEqual({ kind: 'section', id: 's-abc' });
  });

  it('sends anything else out of the site', () => {
    expect(previewLinkAction('https://example.com')).toEqual({
      kind: 'out',
      href: 'https://example.com',
    });
    expect(previewLinkAction('mailto:hi@example.com')).toEqual({
      kind: 'out',
      href: 'mailto:hi@example.com',
    });
    expect(previewLinkAction('//evil.example')).toEqual({ kind: 'out', href: '//evil.example' });
  });

  it('does nothing for an empty link', () => {
    expect(previewLinkAction('')).toBeNull();
    expect(previewLinkAction(null)).toBeNull();
    expect(previewLinkAction('#')).toBeNull();
    expect(previewLinkAction('javascript:alert(1)')).toBeNull();
  });
});
