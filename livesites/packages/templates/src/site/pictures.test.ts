// A section's Pictures and a picture's own choice through every layout (docs/specs/030-site/section-library.md
// "Pictures, whole or filling").
import { describe, expect, it } from 'vitest';
import {
  framedTree,
  insertSection,
  setNodeProps,
  updateSectionTree,
  walkNodes,
  type NodeProps,
  type PicturesLook,
  type Site,
} from '@livesites/design/site';
import {
  blankSite,
  buildSection,
  fillSection,
  sectionVariant,
  swapSectionLayout,
  variantsOf,
} from './index';
import type { ItemContent, SectionContent } from './section-content';
import type { GivenContent } from './section-merge';

const pic = (name: string) => `https://pictures.example/${name}.png`;
const PROJECTS: ItemContent[] = ['tidewater', 'fennel', 'nightjar'].map((n) => ({
  title: n,
  text: `About ${n}.`,
  image: { src: pic(n), alt: n },
}));

function siteWith(variant: string, content: SectionContent): Site {
  const site = blankSite('Studio');
  return insertSection(site, site.pages[0]!.id, {
    ...buildSection(variant, content, { sample: false }),
    id: 'work',
  });
}
const sec = (site: Site) => site.sections.find((s) => s.id === 'work')!;
const fillSite = (site: Site, content: GivenContent['content']) =>
  updateSectionTree(site, 'work', (root) =>
    fillSection(root, sectionVariant(sec(site).variant)!, { content, without: [], items: [] }),
  );
const look = (site: Site) => sec(site).root.props.pictures;
const own = (site: Site, name: string) =>
  [...walkNodes(sec(site).root)].find((n) => n.type === 'image' && n.props.src === pic(name))!;
const choice = ({ show, shape, focus }: NodeProps) => ({ show, shape, focus });
const drawnAs = (site: Site) =>
  [...walkNodes(framedTree(sec(site).root, sec(site).variant))]
    .filter((n) => n.type === 'image' && n.props.src)
    .map((n) => n.props.show);

describe('a new section', () => {
  it('starts Whole in Work and as it was in the others', () => {
    for (const v of variantsOf('work'))
      expect(look(siteWith(v.id, { items: PROJECTS })), v.id).toEqual({ show: 'whole' });
    for (const kind of ['gallery', 'features', 'hero'] as const)
      for (const v of variantsOf(kind)) expect(look(siteWith(v.id, {})), v.id).toBeUndefined();
  });
});

describe('Swap Layout and new words', () => {
  it('keep the section’s choice and one picture’s own through all six Work layouts, so nothing is cut', () => {
    const pictures: PicturesLook = { show: 'whole', shape: '16/9', size: 960 };
    let site = siteWith('work.showcase', { items: PROJECTS, look: { pictures } });
    const mine = own(site, 'fennel');
    site = setNodeProps(site, 'work', mine.id, 'desktop', {
      show: 'fill',
      shape: '1/1',
      focus: 'left',
    });
    for (const v of [...variantsOf('work'), ...variantsOf('work')]) {
      site = swapSectionLayout(site, 'work', v.id);
      expect(sec(site).variant).toBe(v.id);
      expect(look(site), v.id).toEqual(pictures);
      expect(choice(own(site, 'fennel').props), v.id).toEqual({
        show: 'fill',
        shape: '1/1',
        focus: 'left',
      });
      expect(drawnAs(site), v.id).toEqual(['whole', 'fill', 'whole']);
    }
    site = fillSite(site, { heading: 'Selected work' });
    expect(look(site)).toEqual(pictures);
    expect(own(site, 'fennel').props.focus).toBe('left');
  });

  it('never bring a choice to a section saved before there was one', () => {
    let site = siteWith('work.showcase', { items: PROJECTS });
    site = setNodeProps(site, 'work', sec(site).root.id, 'desktop', { pictures: undefined });
    for (const v of variantsOf('work')) {
      site = swapSectionLayout(site, 'work', v.id);
      expect(look(site), v.id).toBeUndefined();
    }
  });

  it('add to a choice part by part, and take a shape away', () => {
    let site = siteWith('gallery.grid', { items: PROJECTS });
    const fill = (pictures: PicturesLook) => {
      site = fillSite(site, { look: { pictures } });
      return look(site);
    };
    expect(fill({ show: 'whole' })).toEqual({ show: 'whole' });
    expect(fill({ shape: '1/1' })).toEqual({ show: 'whole', shape: '1/1' });
    expect(fill({ shape: undefined })).toEqual({ show: 'whole' });
  });
});
