// The width a browser is told a picture is drawn at, in Showcase at each Size (docs/specs/030-site/section-library.md
// "Pictures, whole or filling").
import { describe, expect, it } from 'vitest';
import { insertSection, type PicturesLook } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { sizesFor } from './pictures';

const SRC = 'https://pictures.example/ferry.png';
function sizes(pictures: PicturesLook) {
  const site = blankSite('Studio');
  const section = buildSection(
    'work.showcase',
    { items: [{ title: 'Ferry', image: { src: SRC } }], look: { pictures } },
    { sample: false },
  );
  return [...sizesFor(insertSection(site, site.pages[0]!.id, section)).values()].join();
}

describe('sizesFor', () => {
  it('is no wider than the section draws the picture', () => {
    expect(sizes({ show: 'whole' })).toContain('720px');
    expect(sizes({ show: 'whole', size: 480 })).toContain('480px');
    expect(sizes({ show: 'fill', size: 960 })).toContain('960px');
    expect(sizes({ show: 'whole', size: 'full' })).toMatch(/1[12]\d\dpx/);
  });
});
