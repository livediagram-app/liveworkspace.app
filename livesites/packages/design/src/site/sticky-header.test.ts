// A header that stays in view (docs/specs/030-site/section-library.md "A header that stays in view"): what each layout
// slims to at each size, what a page with one writes, and that a page without one writes nothing new.
import { describe, expect, it } from 'vitest';
import { parseSite } from './parse';
import { defaultSiteTheme } from './presets';
import { renderSitePage } from './render-page';
import { stickyClasses, stickyHeaderCss, stuckHeight } from './sticky-header';
import { SITE_HEADER, type NodeProps, type Site, type SiteNode } from './types';

let n = 0;
const node = (
  type: SiteNode['type'],
  props: NodeProps = {},
  children?: SiteNode[],
  overrides?: SiteNode['overrides'],
): SiteNode => ({
  id: `n${n++}`,
  type,
  props,
  ...(children ? { children } : {}),
  ...(overrides ? { overrides } : {}),
});
const brand = (props: NodeProps = {}) =>
  node('link', { text: 'Shop', textStyle: 'h3', variant: 'ghost', ...props });
const header = (props: NodeProps, ...children: SiteNode[]): SiteNode => ({
  ...node('section', { spacing: 'tight', sticky: true, ...props }, children),
  id: 'head',
});
const phoneRow = { phone: { direction: 'row' as const } };
const classic = () =>
  header({}, node('stack', { direction: 'row' }, [brand(), node('nav')], phoneRow));
const pill = () =>
  header(
    {},
    node('stack', { direction: 'row', radius: 'pill', padding: 'sm' }, [brand(), node('nav')], {
      phone: { direction: 'row', padding: 'xs' },
    }),
  );
const centred = (over: SiteNode[] = [brand()]) =>
  header({}, node('stack', { gap: 'md' }, [...over, node('nav')], phoneRow));

const siteOf = (root: SiteNode): Site => ({
  v: 1,
  settings: { name: 'Shop' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [{ id: 'h', pageId: SITE_HEADER, kind: 'header', root }],
});

describe('what a header slims to', () => {
  it('is 64 on Desktop and 56 on a phone, a pill 74 and 60, a row of links 65', () => {
    for (const [root, desktop, phone] of [
      [classic(), 64, 56],
      [pill(), 74, 60],
      [centred(), 65, 56],
    ] as const) {
      expect(stuckHeight(root, 'desktop')).toBe(desktop);
      expect(stuckHeight(root, 'phone')).toBe(phone);
    }
    expect(stuckHeight(header({ spacing: 'none' }), 'desktop')).toBe(48);
  });

  it('takes back as margin all it gives up, so nothing under it moves', () => {
    expect(stickyHeaderCss(classic())).toContain('.n-head{--ls-so:8px;--ls-sm:24px}');
    // 20 to 5 round the bar and 12 to 0 inside it, both sides of each.
    expect(stickyHeaderCss(pill())).toContain('--ls-so:5px;--ls-sb:0px;--ls-sm:54px');
    expect(stickyHeaderCss(pill())).toContain('--ls-so:4px;--ls-sb:4px;--ls-sm:28px');
  });

  it('scrolls the row over the links away, by the height of what is in it', () => {
    const line = 'var(--ls-t-h3-fs)*var(--ls-t-h3-lh)';
    expect(stickyHeaderCss(centred())).toContain(`--ls-st:calc(-1*(calc(${line}) + 18px))`);
    const css = stickyHeaderCss(
      centred([
        node('stack', { direction: 'row' }, [brand({ src: '/logo' }), node('button')]),
        node('stack', { gap: 'xs', padding: 'xs' }, [
          node('text', { text: 'Since 1990' }),
          node('icon'),
          node('link', { text: 'Hidden', hidden: true }),
        ]),
        node('stack', { padding: 'sm' }, []),
        node('divider'),
      ]),
    );
    expect(css).toContain(`calc(max(max(${line},clamp(32px,var(--ls-t-h3-fs)*1.3,40px)),48px,0px)`);
    expect(css).toContain('calc(calc(var(--ls-t-body-fs)*var(--ls-t-body-lh)) + 40px + 24px)');
    expect(css).toContain(' + 24px + 1px + ');
  });

  it('keeps a roomier header’s foot to the links’ own room', () => {
    const root = centred();
    const roomy = { ...root, props: { ...root.props, spacing: 'normal' as const } };
    expect(stickyHeaderCss(roomy)).toContain('--ls-su:20px;--ls-sm:76px');
  });
});

describe('a page with one', () => {
  it('is marked, sticks in CSS alone and leaves room for jump links', () => {
    expect(stickyClasses(classic())).toBe(' ls-stick');
    expect(stickyClasses(pill())).toBe(' ls-stick');
    expect(stickyClasses(centred())).toBe(' ls-stick ls-stick-2');
    const { html, css } = renderSitePage(siteOf(classic()), 'home');
    expect(html).toMatch(/<header class="ls-sec ls-stick n-head/);
    expect(css).toContain('position:sticky');
    expect(css).toContain('html{--ls-hd:64px;scroll-padding-top:calc(var(--ls-hd) + 16px)}');
    expect(css).toContain('@media (max-width:639px){html{--ls-hd:56px}}');
    expect(css).toContain('animation-timing-function:steps(1)');
    expect(css).not.toContain('ls-cx-side');
    expect(stickyHeaderCss(classic(), { columns: true })).toMatch(
      /\.ls-cx-side,[^{]*\{top:calc\(24px \+ var\(--ls-hd\)\)\}/,
    );
    // The same height at every size writes no rule for a phone.
    expect(stickyHeaderCss(header({ spacing: 'none' }))).not.toContain('html{--ls-hd:48px}}');
  });

  it('is drawn at its height at rest on the canvas, which does not scroll', () => {
    const css = stickyHeaderCss(classic(), { editor: true });
    expect(css).toContain('min-height:48px');
    expect(css).not.toMatch(/sticky|html\{/);
  });

  it('adds nothing to a header that scrolls away', () => {
    const root = classic();
    for (const props of [
      { spacing: 'tight' as const },
      { spacing: 'tight' as const, sticky: false },
    ]) {
      const { html, css } = renderSitePage(siteOf({ ...root, props }), 'home');
      expect(html).not.toContain('ls-stick');
      expect(css).not.toMatch(/ls-stick|--ls-hd|position:sticky/);
    }
  });

  it('is read back, at Desktop alone', () => {
    const root = classic();
    const site = parseSite(
      siteOf({ ...root, overrides: { phone: { sticky: true, spacing: 'none' } } }),
      defaultSiteTheme(),
    )!;
    expect(site.sections[0]!.root.props.sticky).toBe(true);
    expect(site.sections[0]!.root.overrides).toEqual({ phone: { spacing: 'none' } });
    const odd = { ...root, props: { ...root.props, sticky: 'yes' as unknown as boolean } };
    expect(parseSite(siteOf(odd), defaultSiteTheme())!.sections[0]!.root.props).not.toHaveProperty(
      'sticky',
    );
  });
});
