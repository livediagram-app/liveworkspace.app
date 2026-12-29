// The kits' pictures (liveworkspace/docs/specs/010-site/site.md "The kits' pictures"): every kit has one, no two are
// alike, each draws every part as its own template, and each is a static, decorative SVG.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { KITS } from '@liveworkspace/index-client';
import { KitFileArt } from './KitFileArt';
import { KIT_ART, LAYOUTS, SAFE } from './kit-art';
import { MOTIFS } from './kit-art-motifs';
import { TEMPLATE_LOOKS } from './kit-art-pieces';

const draw = (kit: (typeof KITS)[number]) => renderToStaticMarkup(<KitFileArt kit={kit} />);

describe('the kits’ pictures', () => {
  it('gives every kit a picture, its lead piece one of its own parts', () => {
    for (const kit of KITS) {
      const art = KIT_ART[kit.id];
      expect(art, kit.id).toBeTruthy();
      expect(
        kit.parts.map((p) => p.slot),
        kit.id,
      ).toContain(art.lead);
      expect(MOTIFS, kit.id).toContain(art.motif);
      expect(Object.keys(LAYOUTS), kit.id).toContain(art.layout);
    }
    expect(Object.keys(KIT_ART).sort()).toEqual(KITS.map((k) => k.id).sort());
  });

  it('never gives two kits the same hue or the same motif', () => {
    const hues = KITS.map((k) => KIT_ART[k.id].hue);
    const motifs = KITS.map((k) => KIT_ART[k.id].motif);
    expect(new Set(hues).size).toBe(KITS.length);
    expect(new Set(motifs).size).toBe(KITS.length);
  });

  it('never sets the same layout on kits beside or above one another in the gallery', () => {
    // Three across from lg, two from sm: neither may put two of a layout side by side or one above the other.
    for (const cols of [2, 3]) {
      KITS.forEach((kit, i) => {
        const layout = KIT_ART[kit.id].layout;
        const right = i % cols < cols - 1 ? KITS[i + 1] : undefined;
        const below = KITS[i + cols];
        if (right) expect(KIT_ART[right.id].layout, `${kit.id} | ${right.id}`).not.toBe(layout);
        if (below) expect(KIT_ART[below.id].layout, `${kit.id} / ${below.id}`).not.toBe(layout);
      });
    }
  });

  it('keeps every medallion whole in the middle every frame shows', () => {
    for (const [id, { medal }] of Object.entries(LAYOUTS)) {
      expect(medal.x - medal.r, id).toBeGreaterThanOrEqual(SAFE.from);
      expect(medal.x + medal.r, id).toBeLessThanOrEqual(SAFE.to);
    }
  });

  it('draws every part as its own template, never its app’s fallback', () => {
    for (const kit of KITS) {
      for (const part of kit.parts) {
        expect(
          TEMPLATE_LOOKS[`${part.app}:${part.template}`],
          `${kit.id} ${part.slot}`,
        ).toBeTruthy();
      }
    }
  });

  it('draws each kit’s picture differently, one piece per part, its motif on it', () => {
    const drawn = KITS.map(draw);
    expect(new Set(drawn).size).toBe(KITS.length);
    KITS.forEach((kit, i) => {
      const svg = drawn[i]!;
      expect(svg.match(/data-piece=/g)?.length, kit.id).toBe(kit.parts.length);
      expect(svg, kit.id).toContain(`data-motif="${KIT_ART[kit.id].motif}"`);
    });
  });

  it('is decorative, static and fetches nothing', () => {
    for (const kit of KITS) {
      const svg = draw(kit);
      expect(svg.startsWith('<span aria-hidden="true"'), kit.id).toBe(true);
      expect(svg, kit.id).not.toMatch(/<image|href=|<animate|<script/);
    }
  });
});
