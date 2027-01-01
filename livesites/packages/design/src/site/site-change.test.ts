import { describe, expect, it, vi } from 'vitest';
import { defaultSiteTheme } from './presets';
import { siteWithChange } from './site-change';
import type { Site, SiteNode, SiteSection } from './types';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Sites".

const text = (id: string, t: string, more: object = {}): SiteNode => ({
  id,
  type: 'text',
  props: { text: t, ...more },
});
const section = (
  id: string,
  children: SiteNode[],
  more: Partial<SiteSection> = {},
): SiteSection => ({
  id,
  pageId: 'home',
  kind: 'text',
  root: { id: `${id}-root`, type: 'section', props: {}, children },
  ...more,
});
const site = (sections: SiteSection[], more: Partial<Site> = {}): Site => ({
  v: 1,
  settings: { name: 'Bakery' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections,
  ...more,
});
function put(mine: Site, before: Site, after: Site) {
  const leave = vi.fn();
  const out = siteWithChange(mine, before, after, leave);
  return { out, left: leave.mock.calls.map(([what]) => what as string) };
}
const words = (s: Site) =>
  s.sections.map((x) => (x.root.children ?? []).map((n) => `${n.id}:${n.props.text}`).join(' '));

describe('siteWithChange', () => {
  it('takes back my text and keeps theirs in the same section', () => {
    const at = (a: string, b: string) => site([section('s', [text('a', a), text('b', b)])]);
    expect(put(at('was', 'b'), at('mine', 'b'), at('mine', 'theirs'))).toMatchObject({
      out: at('was', 'theirs'),
      left: [],
    });
    const both = put(at('was', 'b'), at('mine', 'b'), at('theirs', 'b'));
    expect(words(both.out)).toEqual(['a:theirs b:b']);
    expect(both.left).toEqual(['sections:s.root#a.props.text']);
  });

  it('keeps one property of a node apart from the next, at each breakpoint too', () => {
    const at = (more: object, overrides?: object) =>
      site([section('s', [{ ...text('a', 'a', more), ...(overrides ? { overrides } : {}) }])]);
    const { out } = put(
      at({}, { tablet: { size: 1 } }),
      at({ align: 'centre' }, { tablet: { size: 1 } }),
      at({ align: 'centre', tone: 'muted' }, { phone: { size: 2 } }),
    );
    expect(out).toEqual(at({ tone: 'muted' }, { phone: { size: 2 } }));
  });

  it('keeps my theme apart from their section, and one theme field from the next', () => {
    const themed = (theme: object, t = 'a') =>
      site([section('s', [text('a', t)])], { theme: { ...defaultSiteTheme(), ...theme } });
    expect(put(themed({}), themed({ one: 1 }), themed({ one: 1, two: 2 }, 'theirs')).out).toEqual(
      themed({ two: 2 }, 'theirs'),
    );
  });

  it('leaves the nodes where the one who moved them put them', () => {
    const at = (...nodes: SiteNode[]) => site([section('s', nodes)]);
    const [a, b, n] = [text('a', 'a'), text('b', 'b'), text('n', 'n')];
    expect(words(put(at(a), at(text('a', 'mine')), at(n, text('a', 'mine'))).out)).toEqual([
      'n:n a:a',
    ]);
    expect(words(put(at(a), at(a, b), at(text('a', 'theirs'), b)).out)).toEqual(['a:theirs']);
    const wrote = put(at(a), at(a, b), at(a, text('b', 'theirs')));
    expect(words(wrote.out)).toEqual(['a:a b:theirs']);
    expect(wrote.left).toEqual(['sections:s.root:shape']);
    const bare = (root: SiteNode) => site([section('s', [], { root })]);
    const root = (t: string): SiteNode => text('r', t);
    expect(put(bare(root('was')), bare(root('mine')), bare(root('theirs'))).out).toEqual(
      bare(root('theirs')),
    );
  });

  it('takes back a section I added or removed, and keeps what they did to the others', () => {
    const [a, b] = [section('a', [text('x', 'x')]), section('b', [text('y', 'y')])];
    const theirs = section('b', [text('y', 'theirs')]);
    expect(
      words(put(site([a]), site([a, b]), site([section('a', [text('x', 'X')]), b])).out),
    ).toEqual(['x:X']);
    const kept = put(site([a]), site([a, b]), site([a, theirs]));
    expect(words(kept.out)).toEqual(['x:x', 'y:theirs']);
    expect(kept.left).toEqual(['sections:b']);
    expect(words(put(site([a, b]), site([b]), site([theirs])).out)).toEqual(['x:x', 'y:theirs']);
    const added = section('c', [text('z', 'z')]);
    expect(words(put(site([a]), site([a]), site([added, a])).out)).toEqual(['z:z', 'x:x']);
  });

  it('tells of a section they removed with an edit of mine in it, and of an order both changed', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((id) => section(id, [text(`${id}t`, id)]));
    const mine = section('a', [text('at', 'mine')]);
    expect(put(site([a!, b!]), site([mine, b!]), site([b!]))).toMatchObject({
      left: ['sections:a'],
    });
    expect(put(site([a!, b!, c!]), site([b!, a!, c!]), site([c!, a!, b!])).left).toEqual([
      'sections:order',
    ]);
  });

  it('drops a section whose page went, and never leaves a site without a page', () => {
    const other = { id: 'p2', route: '/two', title: 'Two' };
    const home = { id: 'home', route: '/', title: 'Home' };
    const two = section('b', [], { pageId: 'p2' });
    const head = section('h', [], { pageId: '@header' });
    const all = site([head, two], { pages: [home, other] });
    expect(put(all, all, site([head], { pages: [home] })).out.sections).toEqual([head]);
    const swapped = put(
      site([], { pages: [home] }),
      site([], { pages: [home, other] }),
      site([], { pages: [other] }),
    );
    expect(swapped.out.pages).toEqual([other]);
  });

  it('merges the saved components', () => {
    const component = (name: string) => ({ id: 'c', name, root: text('r', 'r') }) as never;
    const at = (...components: never[]) => site([], components.length ? { components } : {});
    expect(put(at(), at(), at(component('Card'))).out).toEqual(at(component('Card')));
    expect(put(at(component('Was')), at(component('Mine')), at(component('Theirs'))).out).toEqual(
      at(component('Theirs')),
    );
  });
});
