// The editor's Preview (docs/specs/004-interface-design/site-editor.md "Preview"): a draft's page drawn as the build
// draws it, its page links kept inside the preview and its forms sending nothing.
import { describe, expect, it } from 'vitest';
import { scanTags } from './html';
import {
  PREVIEW_FORM_ATTR,
  previewPage,
  previewLinkFor,
  previewPageOf,
  withFormsOff,
} from './preview';
import { bakerySite } from './testing/fixture-site';

const pageHref = (route: string) => `/site/abc/preview${route === '/' ? '' : route}`;

describe('previewPage', () => {
  it('draws a whole document with the build base rules, the theme and its fonts', () => {
    const doc = previewPage(bakerySite(), 'home', { pageHref });
    expect(doc.html.startsWith('<!doctype html>')).toBe(true);
    expect(doc.html).toContain('<main');
    expect(doc.html).toContain('@layer ls-reset,ls-base;');
    expect(doc.html).toContain('class="ls-site');
    expect(doc.html).toMatch(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com/);
    expect(doc.title).toBeTruthy();
  });

  it('ends the page with "Built with livesites" as the build does, unless told it is hidden', () => {
    const shown = previewPage(bakerySite(), 'home', { pageHref }).html;
    expect(shown).toContain(
      '<a class="ls-bw" href="https://www.livesites.app/" rel="noopener">Built with',
    );
    // The Preview has no build files: the mark comes as a data: picture in its own styles.
    expect(shown).toContain('.ls-bw-m{background-image:url("data:image/svg+xml,');
    // No tracking parameters on the link.
    expect(shown).not.toContain('?ref=');
    const hidden = previewPage(bakerySite(), 'home', { pageHref, builtWith: false }).html;
    expect(hidden).not.toContain('class="ls-badge"');
  });

  it('points page links at the preview, never at the bare route', () => {
    const { html } = previewPage(bakerySite(), 'home', { pageHref });
    const hrefs = scanTags(html)
      .filter((t) => !t.closing && t.name === 'a')
      .map((t) => t.attrs.get('href'));
    expect(hrefs).toContain('/site/abc/preview/menu');
    expect(hrefs).toContain('/site/abc/preview');
    expect(hrefs).not.toContain('/menu');
  });

  it('switches every form off: no address, no method, marked', () => {
    const doc = previewPage(bakerySite(), 'visit', { pageHref });
    const home = previewPage(bakerySite(), 'home', { pageHref });
    const withForm = [doc, home].find((d) => d.hasForms)!;
    expect(withForm).toBeTruthy();
    const forms = scanTags(withForm.html).filter((t) => !t.closing && t.name === 'form');
    expect(forms.length).toBeGreaterThan(0);
    for (const f of forms) {
      expect(f.attrs.has('action')).toBe(false);
      expect(f.attrs.has('method')).toBe(false);
      expect(f.attrs.has(PREVIEW_FORM_ATTR)).toBe(true);
    }
    expect(withForm.html).not.toContain('/_contact/');
  });

  it('carries no script', () => {
    const { html } = previewPage(bakerySite(), 'home', { pageHref });
    expect(scanTags(html).some((t) => t.name === 'script')).toBe(false);
  });
});

describe('withFormsOff', () => {
  it('keeps the rest of the form tag and the markup around it', () => {
    expect(
      withFormsOff(
        '<p>a</p><form class="x" data-form="s1" method="post" action="/_contact/s1"><input></form>',
      ),
    ).toBe(`<p>a</p><form class="x" data-form="s1" ${PREVIEW_FORM_ATTR}=""><input></form>`);
  });
});

describe('previewLinkFor', () => {
  const link = previewLinkFor(bakerySite(), pageHref);
  it('writes section, address and email links as the published page does', () => {
    expect(link({ kind: 'section', sectionId: 's1' })).toBe('#s-s1');
    expect(link({ kind: 'url', url: 'https://example.com/' })).toBe('https://example.com/');
    expect(link({ kind: 'url', url: 'javascript:alert(1)' })).toBeNull();
    expect(link({ kind: 'email', email: 'hi@example.com' })).toBe('mailto:hi@example.com');
  });
  it('leaves out a link to a collection route or a page that is gone', () => {
    expect(link({ kind: 'page', pageId: 'journal' })).toBeNull();
    expect(link({ kind: 'page', pageId: 'nope' })).toBeNull();
  });
});

describe('previewPageOf', () => {
  it('finds a page by its route, and no collection route', () => {
    expect(previewPageOf(bakerySite(), '/menu')?.id).toBe('menu');
    expect(previewPageOf(bakerySite(), '/journal/[slug]')).toBeNull();
    expect(previewPageOf(bakerySite(), '/nowhere')).toBeNull();
  });
});
