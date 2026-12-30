// A footer column's lines as links (docs/specs/030-site/section-library.md "A footer column's lines are links"; site-
// model.md, a link with no `link`, and "Limits"): where an unlinked link goes, how it is drawn, and an older footer's
// columns read as one link per line.
import { describe, expect, it } from 'vitest';
import {
  autoLink,
  defaultSiteTheme,
  parseSite,
  renderSectionHtml,
  SITE_FOOTER,
  SITE_LIMITS,
  type Site,
  type SiteNode,
} from './index';
import { footerLines, ITEM_LINES } from './footer-lines';

const site = (root: SiteNode, kind: 'footer' | 'text' = 'footer'): Site => ({
  v: 1,
  settings: { name: 'Fieldwork' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [{ id: 's1', pageId: kind === 'footer' ? SITE_FOOTER : 'home', kind, root }],
});

const column = (lines: string, props: SiteNode['props'] = {}): SiteNode => ({
  id: 'col',
  type: 'section',
  props: {},
  children: [
    {
      id: 'item',
      type: 'stack',
      name: 'Item',
      props: { direction: 'column' },
      children: [
        { id: 'title', type: 'text', name: 'Item Title', props: { text: 'Follow' } },
        {
          id: 'lines',
          type: 'text',
          name: 'Item Text',
          props: { text: lines, textStyle: 'small', color: { token: 'muted' }, ...props },
        },
      ],
    },
  ],
});

describe('autoLink', () => {
  it('sends an email address to mailto and a phone number to tel', () => {
    expect(autoLink('hello@fieldwork.studio')).toEqual({
      kind: 'email',
      email: 'hello@fieldwork.studio',
    });
    expect(autoLink(' 0113 496 0213 ')).toEqual({ kind: 'url', url: 'tel:01134960213' });
    expect(autoLink('+44 (0)113 496-0213')).toEqual({ kind: 'url', url: 'tel:+4401134960213' });
  });

  it('leaves other words, years, short numbers and many lines alone', () => {
    for (const w of [undefined, '', 'Instagram', '1988-2026', '12345', 'a@b', 'x@y.z\nmore'])
      expect(autoLink(w)).toBeNull();
    expect(autoLink('1'.repeat(16))).toBeNull();
  });
});

describe('a link node with no address', () => {
  const link = (props: SiteNode['props']): Site =>
    site({
      id: 'r',
      type: 'section',
      props: {},
      children: [{ id: 'ln', type: 'link', props: { variant: 'ghost', ...props } }],
    });

  it('is drawn as words', () => {
    const s = link({ text: 'Newsletter' });
    const html = renderSectionHtml(s, s.sections[0]!);
    expect(html).toMatch(/<span class="ls-link ls-plain[^"]*"[^>]*>Newsletter<\/span>/);
    expect(html).not.toContain('aria-disabled');
  });

  it('goes to its words when they are an email or a phone number', () => {
    const e = link({ text: 'hello@fieldwork.studio' });
    expect(renderSectionHtml(e, e.sections[0]!)).toContain('href="mailto:hello@fieldwork.studio"');
    const t = link({ text: '0113 496 0213' });
    expect(renderSectionHtml(t, t.sections[0]!)).toContain('href="tel:01134960213"');
  });

  it('goes where its own link says first', () => {
    const s = link({ text: 'Instagram', link: { kind: 'url', url: 'https://instagram.com/fw' } });
    expect(renderSectionHtml(s, s.sections[0]!)).toContain('href="https://instagram.com/fw"');
  });

  it('keeps a button with nowhere to go a disabled link', () => {
    const s = site({
      id: 'r',
      type: 'section',
      props: {},
      children: [{ id: 'b', type: 'button', props: { text: 'Go' } }],
    });
    expect(renderSectionHtml(s, s.sections[0]!)).toContain('aria-disabled="true"');
  });
});

describe('an older footer column', () => {
  it('is read as one unlinked link per line, in its text style, colour and alignment', () => {
    const out = footerLines(
      column('Instagram\n\n  Newsletter ', { textAlign: 'center', hidden: true }),
    );
    const lines = out.children![0]!.children![1]!;
    expect(lines).toMatchObject({
      id: 'lines',
      type: 'stack',
      name: ITEM_LINES,
      props: { direction: 'column', color: { token: 'muted' }, align: 'center', hidden: true },
    });
    expect(lines.children).toEqual([
      {
        id: 'linesl0',
        type: 'link',
        name: 'Item Point',
        props: { text: 'Instagram', textStyle: 'small', variant: 'ghost', textAlign: 'center' },
      },
      {
        id: 'linesl1',
        type: 'link',
        name: 'Item Point',
        props: { text: 'Newsletter', textStyle: 'small', variant: 'ghost', textAlign: 'center' },
      },
    ]);
  });

  it('aligns end lines to the end and defaults a missing style to Small', () => {
    const root = column('One', { textAlign: 'end', textStyle: undefined });
    const lines = footerLines(root).children![0]!.children![1]!;
    expect(lines.props.align).toBe('end');
    expect(lines.children![0]!.props.textStyle).toBe('small');
  });

  it('is the same tree read twice, and avoids an id already used', () => {
    const root = column('A\nB');
    root.children!.push({ id: 'linesl0', type: 'text', props: { text: 'taken' } });
    const once = footerLines(root);
    expect(footerLines(root)).toEqual(once);
    expect(once.children![0]!.children![1]!.children!.map((n) => n.id)).toEqual([
      'linesl0-1',
      'linesl1',
    ]);
  });

  it('leaves a column with no words, one past the node limit, kept content and other text alone', () => {
    const empty = column('  \n ');
    expect(footerLines(empty)).toBe(empty);
    const big = column(Array.from({ length: SITE_LIMITS.nodes }, (_, i) => `L${i}`).join('\n'));
    expect(footerLines(big)).toBe(big);
    const kept: SiteNode = {
      id: 'r',
      type: 'section',
      props: {},
      children: [
        { id: 'k', type: 'stack', name: 'Kept From Another Layout', props: {}, children: [] },
        { id: 't', type: 'text', name: 'Item Text', props: { text: 'Not in an item' } },
        { id: 'leaf', type: 'divider', props: {} },
      ],
    };
    expect(footerLines(kept)).toBe(kept);
  });

  it('is migrated as a footer section or component loads, never another kind', () => {
    const raw: unknown = JSON.parse(
      JSON.stringify({
        ...site(column('Instagram\nNewsletter')),
        components: [{ id: 'c1', name: 'Foot', kind: 'footer', root: column('A\nB') }],
      }),
    );
    const parsed = parseSite(raw, defaultSiteTheme())!;
    expect(parsed.sections[0]!.root.children![0]!.children![1]!.name).toBe(ITEM_LINES);
    expect(parsed.components![0]!.root.children![0]!.children![1]!.name).toBe(ITEM_LINES);
    const text = parseSite(
      JSON.parse(JSON.stringify(site(column('A\nB'), 'text'))),
      defaultSiteTheme(),
    )!;
    expect(text.sections[0]!.root.children![0]!.children![1]!.type).toBe('text');
  });
});
