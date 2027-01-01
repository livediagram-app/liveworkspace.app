import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FeatureScene } from '@/components/scene/FeatureScene';
import { LANDING_SECTIONS } from './landing-content';

describe('feature card art', () => {
  for (const section of LANDING_SECTIONS)
    for (const item of section.items)
      it(`${section.id}: ${item.title}`, () => {
        const html = renderToStaticMarkup(<>{item.art}</>);
        expect(html).toMatch(/^<[a-z]+ [^>]*aria-hidden="true"/);
        expect(html).not.toMatch(/NaN|undefined/);
      });
});

describe('scenes', () => {
  it.each(LANDING_SECTIONS.map((s) => [s.scene]))(
    '%s has one name and nothing to press',
    (scene) => {
      const html = renderToStaticMarkup(<FeatureScene scene={scene} />);
      expect(html.match(/role="img"/g)).toHaveLength(1);
      expect(html).toMatch(/^<div role="img" aria-label="[^"]{40,}"/);
      expect(html).not.toMatch(/<(?:a|button|input)\b|NaN|undefined/);
    },
  );
});
