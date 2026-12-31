import { markupBounds } from '@liveworkspace/icons/centring';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { articles, categories } from '@/lib/articles';
import { FEATURE_CATEGORY_ICONS, FEATURE_ICONS } from '@/editions/livepeople/lib/featureIcons';
import { FEATURE_CATEGORY_HEX, FEATURE_ENTITY_HEX } from '@/editions/livepeople/lib/featureColours';
import { FEATURE_FALLBACK_HEX } from '@liveworkspace/help-site/lib/feature-tile';
import { site } from '@/lib/help-site';

const { featureColour, featureIcon } = site;

// The feature-card icon + accent resolution (liveworkspace/docs/specs/017-help/help-centre.md).
//
// A missing key resolves to a valid icon, so it needs a test rather than a look.

const featureCategories = categories.filter((c) => c.kind === 'feature');

describe('feature category fallbacks', () => {
  it('found the feature categories at all', () => {
    expect(featureCategories.length).toBeGreaterThan(4);
  });

  it('gives every feature category a glyph and a hue', () => {
    const missing = featureCategories.filter(
      (c) => !FEATURE_CATEGORY_ICONS[c.slug] || !FEATURE_CATEGORY_HEX[c.slug],
    );
    expect(missing.map((c) => c.slug)).toEqual([]);
  });

  it('gives each category a distinct hue, so the fallback still groups', () => {
    const hues = featureCategories.map((c) => FEATURE_CATEGORY_HEX[c.slug]);
    expect(new Set(hues).size).toBe(hues.length);
  });

  it('defines no category fallback for a slug that is not a feature category', () => {
    const known = new Set(featureCategories.map((c) => c.slug));
    expect(Object.keys(FEATURE_CATEGORY_ICONS).filter((s) => !known.has(s))).toEqual([]);
    expect(Object.keys(FEATURE_CATEGORY_HEX).filter((s) => !known.has(s))).toEqual([]);
  });
});

describe('featureIcon / featureColour', () => {
  it("prefers the feature's own glyph and hue over its category's", () => {
    // `log-a-catchup` has both a bespoke entry and a category (catchups) fallback.
    expect(featureIcon('log-a-catchup', 'catchups')).toBe(FEATURE_ICONS['log-a-catchup']);
    expect(featureColour('log-a-catchup', 'catchups')).toBe(FEATURE_ENTITY_HEX['log-a-catchup']);
  });

  it('falls back to the top-level category for an unregistered slug', () => {
    expect(featureIcon('no-such-feature', 'collaboration')).toBe(
      FEATURE_CATEGORY_ICONS['collaboration'],
    );
    expect(featureColour('no-such-feature', 'collaboration')).toBe(
      FEATURE_CATEGORY_HEX['collaboration'],
    );
  });

  it('reads a NESTED category slug down to its first segment', () => {
    expect(featureIcon('no-such-feature', 'collaboration/sharing')).toBe(
      FEATURE_CATEGORY_ICONS['collaboration'],
    );
    expect(featureColour('no-such-feature', 'collaboration/sharing')).toBe(
      FEATURE_CATEGORY_HEX['collaboration'],
    );
  });

  it('falls back to the neutral defaults when there is no category either', () => {
    expect(featureIcon('no-such-feature')).toBe(FEATURE_ICONS['person-timeline']);
    expect(featureColour('no-such-feature')).toBe(FEATURE_FALLBACK_HEX);
  });
});

describe('the catalogue as rendered', () => {
  const inFeatureCategories = articles.filter((a) =>
    featureCategories.some((c) => a.categorySlug.split('/')[0] === c.slug),
  );

  it('draws the Timeline glyph only on the Timeline card', () => {
    const wrong = inFeatureCategories.filter(
      (a) =>
        a.slug !== 'person-timeline' &&
        featureIcon(a.slug, a.categorySlug) === FEATURE_ICONS['person-timeline'],
    );
    expect(wrong.map((a) => a.slug)).toEqual([]);
  });

  it('resolves a glyph and an accent for every feature card', () => {
    for (const a of inFeatureCategories) {
      expect(featureIcon(a.slug, a.categorySlug)).toBeTruthy();
      expect(featureColour(a.slug, a.categorySlug)).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  // A new article with no glyph falls back to its category's and looks like its neighbours; nothing at runtime notices.
  it('gives every feature card a glyph of its own, not just a fallback', () => {
    const undrawn = inFeatureCategories
      .filter((a) => !FEATURE_ICONS[a.slug])
      .map((a) => `${a.categorySlug}/${a.slug}`);
    expect(undrawn).toEqual([]);
  });

  // A bespoke glyph paired with a category hue (or the reverse) reads as an
  // oversight, so the two per-feature maps are kept key-for-key identical.
  it('keeps the per-feature icon and hue maps in step', () => {
    const iconKeys = Object.keys(FEATURE_ICONS).sort();
    const hueKeys = Object.keys(FEATURE_ENTITY_HEX).sort();
    expect(iconKeys).toEqual(hueKeys);
  });
});

describe('feature icon geometry', () => {
  // Every glyph draws inside its 24-unit box (docs/specs/004-interface-design/iconography.md), stroke included.
  // A malformed path escapes the box and renders as clipped fragments.
  const outside = (markup: string) => {
    const b = markupBounds(markup, Number(/stroke-width="([\d.]+)"/.exec(markup)?.[1] ?? 0));
    // Null = unmeasurable (a rotated sticky note); only measurable geometry is held to the box.
    return !!b && (b.minX < 0 || b.minY < 0 || b.maxX > 24 || b.maxY > 24);
  };

  it('keeps every feature glyph inside its viewBox', () => {
    const escaped = Object.entries(FEATURE_ICONS)
      .filter(([, node]) => outside(renderToStaticMarkup(node)))
      .map(([slug]) => slug);
    expect(escaped).toEqual([]);
  });
});
