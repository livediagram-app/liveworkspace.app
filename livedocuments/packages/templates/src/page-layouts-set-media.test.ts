import { describe, expect, it } from 'vitest';
import {
  shrinkTextToBox,
  type Element,
  type ImageElement,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { kit } from './page-layout-kit';
import { marker, onPicture, playButton, scrimChip } from './page-layouts-set-media';
import { PAGE_LAYOUTS } from './page-layouts';
import { ON_SCRIM } from './slide-layout-kit';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Media infographics" (Work Tracker 1743): the page a picture or a video leads, at
// least six layouts, each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const MEDIA = PAGE_LAYOUTS.filter((l) => l.category === 'media');
const NEW_AND_REBUILT = [
  'poster',
  'behind-the-scenes',
  'event',
  'product-shot',
  'photo-gallery',
  'captioned-photo',
  'video-feature',
];

// Content boxes (the page less its margins) of the shapes an infographic page offers: A4, Letter, a 4:5 post, a story,
// a square and A4 turned landscape.
const BOXES = {
  a4: { x: 56, y: 56, width: 682, height: 1011, bleed: 56 },
  letter: { x: 57, y: 57, width: 702, height: 942, bleed: 57 },
  post: { x: 76, y: 76, width: 929, height: 1199, bleed: 76 },
  story: { x: 76, y: 76, width: 929, height: 1769, bleed: 76 },
  square: { x: 76, y: 76, width: 929, height: 929, bleed: 76 },
  landscape: { x: 56, y: 56, width: 1011, height: 682, bleed: 56 },
};

const texts = (els: Element[]) => els.filter((el): el is TextElement => el.type === 'text');
const images = (els: Element[]) => els.filter((el) => el.type === 'image');
const area = (el: Element) => ('width' in el ? el.width * el.height : 0);
const overlap = (a: TextElement, b: TextElement) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 2 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 2;
const build = (id: string, box = BOXES.a4) => pageLayoutById(id as never).build(box);

describe('the Media infographic layouts', () => {
  it('let a picture lead with nine layouts, each a different job, none shared with slides', () => {
    expect(MEDIA.map((l) => l.id)).toEqual([...NEW_AND_REBUILT, 'coming-soon', 'travel-poster']);
    expect(new Set(MEDIA.map((l) => l.label)).size).toBe(MEDIA.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of MEDIA) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in, in one tight line', () => {
    for (const l of MEDIA.filter((m) => NEW_AND_REBUILT.includes(m.id))) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      expect(l.whenToUse.length, l.id).toBeLessThanOrEqual(115);
    }
  });

  it('remove the layouts that scored under 8', () => {
    for (const gone of ['gig-poster', 'exhibition', 'hiring', 'big-sale', 'giveaway']) {
      expect(pageLayoutById(gone as never), gone).toBeUndefined();
    }
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part on the page on ${shape}, no words over others, every text fitting its box`, () => {
      for (const id of NEW_AND_REBUILT) {
        const els = build(id, box);
        expect(texts(els).length, id).toBeGreaterThan(3);
        // A picture set to the page's edges reaches its bleed; nothing else leaves the box.
        const reach = (el: Element) => (el.type === 'image' || el.type === 'shape' ? box.bleed : 0);
        for (const el of els) {
          if (el.type === 'arrow') continue;
          const r = reach(el) + 1;
          expect(el.x, `${id} ${el.id}`).toBeGreaterThanOrEqual(box.x - r);
          expect(el.y, `${id} ${el.id}`).toBeGreaterThanOrEqual(box.y - r);
          expect(el.x + el.width, `${id} ${el.id}`).toBeLessThanOrEqual(box.x + box.width + r);
          expect(el.y + el.height, `${id} ${el.id}`).toBeLessThanOrEqual(box.y + box.height + r);
        }
        const ts = texts(els);
        for (const t of ts) expect(shrinkTextToBox(t), `${id} "${t.label}"`).toBe(t);
        for (let i = 0; i < ts.length; i += 1) {
          for (let j = i + 1; j < ts.length; j += 1) {
            // A header line's two kickers share its band; a date tile's words sit inside its tile.
            if (ts[i]!.textCase === 'upper' && ts[j]!.textCase === 'upper') continue;
            if (ts[i]!.textColor && ts[i]!.textColor === ts[j]!.textColor && id === 'event')
              continue;
            expect(overlap(ts[i]!, ts[j]!), `${id}: "${ts[i]!.label}" / "${ts[j]!.label}"`).toBe(
              false,
            );
          }
        }
      }
    });
  }

  it('make the picture the largest thing on the page', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      for (const id of NEW_AND_REBUILT) {
        const els = build(id, box);
        const biggest = els.reduce((a, b) => (area(b) > area(a) ? b : a));
        const pic = images(els).reduce((a, b) => (area(b) > area(a) ? b : a));
        expect(biggest, id).toBe(pic);
        expect(area(pic) / (box.width * box.height), id).toBeGreaterThan(0.18);
      }
    }
  });

  it('fill Product Shot’s frame with the photo, about square, never with bands round it', () => {
    // The canvas draws white under a picture that is not a cut-out, so `contain` would band a normal photo in white.
    for (const box of Object.values(BOXES)) {
      const [pic] = images(build('product-shot', box));
      expect(pic!.objectFit, box.width + 'x' + box.height).toBe('cover');
      const aspect = pic!.width / pic!.height;
      expect(aspect, box.width + 'x' + box.height).toBeGreaterThanOrEqual(0.75);
      expect(aspect, box.width + 'x' + box.height).toBeLessThanOrEqual(1.4);
    }
  });

  it('keep Travel’s empty picture face clear of its fare stamp', () => {
    for (const box of Object.values(BOXES)) {
      const els = build('travel-poster', box);
      const pic = images(els)[0] as ImageElement;
      const stamp = els.find((el) => el.type === 'shape' && el.shape === 'circle') as ShapeElement;
      const f = pic.emptyFaceArea!;
      expect(f, `${box.width}x${box.height}`).toBeDefined();
      const faceBottom = pic.y + (f.y + f.height) * pic.height;
      expect(faceBottom, `${box.width}x${box.height}`).toBeLessThanOrEqual(stamp.y);
    }
  });

  it('set Poster’s picture to every edge, its words on a scrim in near-white ink', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = build('poster', box);
      const [pic] = images(els);
      expect([pic!.x, pic!.y, pic!.width, pic!.height]).toEqual([
        box.x - box.bleed,
        box.y - box.bleed,
        box.width + 2 * box.bleed,
        box.height + 2 * box.bleed,
      ]);
      for (const t of texts(els)) expect(t.textColor, t.label).toBe(ON_SCRIM);
      expect(texts(els).find((t) => t.label === 'Leave only footprints.')).toBeDefined();
      // The empty frame's Select Image sits clear of the scrim.
      expect(pic!.type === 'image' && pic!.emptyFaceArea).toBeTruthy();
    }
    // A landscape column is too narrow for the hashtag beside the address.
    expect(texts(build('poster', BOXES.landscape)).some((t) => t.label === '#LoveNorthmoor')).toBe(
      false,
    );
  });

  it('mark the one thing in the accent: the date, the price, the pick, the play button, the markers', () => {
    const accents = (id: string) =>
      build(id).filter((el) => el.type === 'shape' && el.colorPreset === 'bold');
    expect(accents('event')).toHaveLength(1);
    expect((accents('product-shot')[0] as { label?: string }).label).toBe('£64');
    expect((accents('photo-gallery')[0] as { label?: string }).label).toBe('Overall winner');
    expect(accents('video-feature')).toHaveLength(1);
    // Three markers on the photo and the three numbers of the key.
    expect(accents('captioned-photo').map((el) => (el as { label?: string }).label)).toEqual([
      '1',
      '2',
      '3',
      '1',
      '2',
      '3',
    ]);
    // The story's last step is where it ends.
    expect((accents('behind-the-scenes')[0] as { label?: string }).label).toBe('4');
  });

  it('builds its new parts: a marker, a play button and a scrim chip', () => {
    const k = kit(BOXES.a4);
    const m = marker(k, 100, 100, 40, '2') as ShapeElement;
    expect(m).toMatchObject({ label: '2', colorPreset: 'bold', strokeColor: ON_SCRIM });
    expect([m.x + 20, m.y + 20]).toEqual([BOXES.a4.x + 100, BOXES.a4.y + 100]);
    const [disc, tri] = playButton(k, 200, 200, 80);
    expect(disc).toMatchObject({ colorPreset: 'bold' });
    expect(tri).toMatchObject({ shape: 'triangle', rotation: 90, fillColor: ON_SCRIM });
    const [chip, words] = scrimChip(k, 0, 0, 'Birds') as [ShapeElement, TextElement];
    expect(chip.width).toBe(words.width);
    expect(onPicture(words, 0.8)).toMatchObject({ opacity: 0.8 });
    expect(onPicture(words).opacity).toBeUndefined();
  });

  it('keep the same texts on every tall page, so words written for one fit another; a square drops at most a few', () => {
    const labels = (id: string, box: (typeof BOXES)[keyof typeof BOXES]) =>
      build(id, box).flatMap((el) => ('label' in el && el.label ? [el.label] : []));
    for (const id of NEW_AND_REBUILT) {
      const a4 = labels(id, BOXES.a4);
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(id, box), id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        const some = labels(id, box);
        expect(a4, id).toEqual(expect.arrayContaining(some));
        expect(some.length, id).toBeGreaterThanOrEqual(a4.length - 4);
      }
    }
  });
});
