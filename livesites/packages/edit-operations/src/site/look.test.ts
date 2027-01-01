// A section's look through change_site (docs/specs/024-agents/site-for-agents.md "fill_section"): its Pictures, where a
// Features section's details sit, a picture's own choice, and a feature's subtitle and detail.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { walkNodes, type Site } from '@livesites/design/site';
import { itemParts } from '@livesites/templates/site';
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges } from './index';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const apply = (changes: SiteChange[], site?: Site) => {
  const tab: Tab = { id: 't1', name: 'Studio', elements: [], ...(site ? { site } : {}) };
  return applySiteChanges(tab, changes, { links });
};
function run(changes: SiteChange[], site?: Site) {
  const out = apply(changes, site);
  if ('refusal' in out) throw new Error(out.refusal.message);
  return { site: out.tab.site!, lines: out.lines };
}
const refusal = (changes: SiteChange[], site: Site) => {
  const out = apply(changes, site);
  return 'refusal' in out ? out.refusal.message : null;
};
const SRC = 'https://pictures.example/ferry.png';
const blank = () => run([{ op: 'start', blank: true }]).site;
const add = (variant: string, content: object, site = blank()) =>
  run([{ op: 'add_section', variant, content }], site);
const last = (site: Site) => site.sections.filter((s) => s.pageId === site.pages[0]!.id).at(-1)!;
const fill = (site: Site, content: object) =>
  run([{ op: 'fill_section', section: last(site).id, content }], site);
const pictures = (site: Site) => last(site).root.props.pictures;
const image = (site: Site) =>
  [...walkNodes(last(site).root)].find((n) => n.type === 'image' && n.props.src)!.props;

describe('content.pictures', () => {
  it('sets Show, Shape and Size, named or in px, part by part', () => {
    let { site } = add('work.showcase', { items: [{ title: 'Ferry', image: { src: SRC } }] });
    expect(pictures(site)).toEqual({ show: 'whole' });
    ({ site } = fill(site, { pictures: { shape: '16/9', size: 'small' } }));
    expect(pictures(site)).toEqual({ show: 'whole', shape: '16/9', size: 480 });
    ({ site } = fill(site, { pictures: { show: 'fill', shape: 'auto', size: 960 } }));
    expect(pictures(site)).toEqual({ show: 'fill', size: 960 });
    ({ site } = fill(site, { pictures: { size: 'full' } }));
    expect(pictures(site)).toEqual({ show: 'fill', size: 'full' });
    ({ site } = fill(site, { pictures: null, heading: 'Work' }));
    expect(pictures(site)).toEqual({ show: 'fill', size: 'full' });
  });

  it('refuses what it does not take, naming what it does', () => {
    const { site } = add('work.grid', { items: [{ title: 'Ferry', image: { src: SRC } }] });
    const no = (content: object) =>
      refusal([{ op: 'fill_section', section: last(site).id, content }], site);
    expect(no({ pictures: 'whole' })).toBe('content.pictures is { show, shape, size }.');
    expect(no({ pictures: { show: 'zoom' } })).toBe(
      'content.pictures.show takes whole, own, fill.',
    );
    expect(no({ pictures: { shape: 'round' } })).toMatch(
      /^content\.pictures\.shape takes auto, 1\/1/,
    );
    expect(no({ pictures: { size: 500 } })).toMatch(/small \(480 px\)/);
    expect(no({ items: [{ title: 'Ferry', image: { src: SRC, keep: 'middle' } }] })).toMatch(
      /keep takes top-left/,
    );
    expect(no({ details: 'left' })).toBe('content.details takes above, beside, column.');
  });

  it('says so where a section has no such choice', () => {
    expect(add('team.grid', { pictures: { show: 'whole' } }).lines.join()).toMatch(
      /does not draw: .*pictures/,
    );
  });

  it('is not a prop of set_node', () => {
    const { site } = add('work.grid', { items: [{ title: 'Ferry', image: { src: SRC } }] });
    const set = (props: Record<string, unknown>) =>
      refusal([{ op: 'set_node', section: last(site).id, node: last(site).root.id, props }], site);
    expect(set({ pictures: { show: 'fill' } })).toMatch(/^pictures: use fill_section/);
    expect(set({ details: 'beside' })).toMatch(/^details: use fill_section/);
  });
});

describe('a picture’s own choice', () => {
  it('goes with the picture: show, keep and shape', () => {
    const { site } = add('work.grid', {
      items: [{ title: 'Ferry', image: { src: SRC, show: 'fill', keep: 'left', shape: '1/1' } }],
    });
    expect(image(site)).toMatchObject({ show: 'fill', focus: 'left', shape: '1/1' });
    const auto = add('work.grid', {
      items: [{ title: 'Ferry', image: { src: SRC, shape: 'auto' } }],
    });
    expect(image(auto.site).shape).toBeUndefined();
  });
});

describe('a feature’s subtitle and detail', () => {
  const JOBS = [
    { title: 'Head of Design', subtitle: 'Fernway Bank', meta: '2022 to now' },
    { title: 'Designer' },
  ];
  const parts = (site: Site) => itemParts(site, last(site)).map(({ id: _id, ...p }) => p);

  it('are drawn, sit where asked, and are said to be drawn', () => {
    const { site, lines } = add('features.list', { items: JOBS, details: 'column' });
    expect(parts(site)).toEqual([{ subtitle: 'Fernway Bank', meta: '2022 to now' }, {}]);
    expect(last(site).root.props.details).toBe('column');
    expect(lines.join()).not.toMatch(/does not draw/);
  });

  it('come with add_item, whatever its neighbour has', () => {
    const { site } = add('features.list', { items: JOBS });
    const more = (content: object) =>
      run([{ op: 'add_item', section: last(site).id, content }], site).site;
    expect(parts(more({ title: 'Junior', meta: '2013', subtitle: 'Oakline' })).at(-1)).toEqual({
      subtitle: 'Oakline',
      meta: '2013',
    });
    expect(parts(more({ title: 'Junior', meta: '2013' })).at(-1)).toEqual({ meta: '2013' });
    expect(parts(more({ title: 'Junior' })).at(-1)).toEqual({});
  });
});

describe('a link’s share picture', () => {
  const link = { url: 'https://tool.example/' };
  const added = (img: object, to: object = link) =>
    image(add('work.grid', { items: [{ title: 'Tool', image: img, link: to }] }).site).shareSrc;

  it('is recorded when its address says so, or the agent does, and not otherwise', () => {
    expect(added({ src: 'https://www.tool.example/og.png' })).toBe(
      'https://www.tool.example/og.png',
    );
    expect(added({ src: SRC })).toBeUndefined();
    expect(added({ src: SRC, share: true })).toBe(SRC);
    expect(added({ src: SRC, share: false })).toBeUndefined();
    expect(added({ src: 'https://tool.example/og.png' }, { email: 'a@b.example' })).toBeUndefined();
    expect(
      refusal(
        [
          {
            op: 'add_section',
            variant: 'work.grid',
            content: { items: [{ image: { src: SRC, share: 'yes' } }] },
          } as never,
        ],
        blank(),
      ),
    ).toContain('share is true or false');
  });

  it('goes with its picture through a swap, and not to the one that takes its place', () => {
    const { site } = add('work.grid', {
      items: [{ title: 'Tool', image: { src: SRC, share: true }, link }],
    });
    const swapped = run(
      [{ op: 'swap_section', section: last(site).id, variant: 'work.showcase' }],
      site,
    ).site;
    expect(image(swapped).shareSrc).toBe(SRC);
    const other = 'https://photos.example/harbour.jpg';
    expect(image(fill(swapped, { items: [{ image: { src: other } }] }).site)).toMatchObject({
      src: other,
    });
    expect(
      image(fill(swapped, { items: [{ image: { src: other } }] }).site).shareSrc,
    ).toBeUndefined();
  });
});
