// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HeroBand, HeroTitleMark, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import { aiEditingHeroArt } from './ai-editing/ai-editing-art';
import { aiSettingsHeroArt } from './ask/AiSettingsHeroArt';
import { pagePickerHeroArt } from './ask/PagePickerHeroArt';
import { describeStructureHeroArt } from './describe-structure/DescribeStructureHeroArt';
import { pageTrashHeroArt } from './page-trash/PageTrashHeroArt';
import { publishHeroArt } from './publishing/PublishHeroArt';
import { setupHeroArt } from './setup/SetupHeroArt';

// liveworkspace/docs/specs/004-index/dialog-hero-header.md "Art": liveknowledge's own dialogs' art, each beside its
// dialog, held to the rules the shared folder's art is held to.
const COMPONENTS = import.meta.dirname;
const arts: { file: string; art: HeroArt }[] = [
  { file: 'ai-editing/ai-editing-art.tsx', art: aiEditingHeroArt },
  { file: 'ask/AiSettingsHeroArt.tsx', art: aiSettingsHeroArt },
  // Work Tracker 1706: the modals that waited for art of their own.
  { file: 'publishing/PublishHeroArt.tsx', art: publishHeroArt },
  { file: 'ask/PagePickerHeroArt.tsx', art: pagePickerHeroArt },
  { file: 'setup/SetupHeroArt.tsx', art: setupHeroArt },
  { file: 'page-trash/PageTrashHeroArt.tsx', art: pageTrashHeroArt },
  { file: 'describe-structure/DescribeStructureHeroArt.tsx', art: describeStructureHeroArt },
];

describe.each(arts.map((a) => ({ ...a, name: a.art.name })))('$name', ({ file, art }) => {
  it('paints only in the tokens, fetches nothing and uses no filter', () => {
    const source = readFileSync(join(COMPONENTS, file), 'utf8');
    // The hero art's own lines (AI Editing's file also holds its cards' pictures, in theme classes).
    const heroPart = source.split(/\n\/\/ The cards' pictures/)[0]!;
    expect(heroPart).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(heroPart).not.toMatch(/\b(rgb|hsl|oklch)\(/);
    expect(heroPart).not.toMatch(/<image\b|<img\b|url\(|href=/);
    expect(heroPart).not.toMatch(/\bfilter\b|blur\(|drop-shadow/);
  });

  it('draws a texture and one corner piece, shown from `sm`, and no centre piece', () => {
    const { container } = render(<HeroBand art={art} />);
    const band = container.querySelector('[data-dialog-hero-art]') as HTMLElement;
    expect(band.getAttribute('data-dialog-hero-art')).toBe(art.name);
    expect(band.style.backgroundImage).toContain('gradient');
    const pieces = [...band.children];
    expect(pieces).toHaveLength(1);
    const piece = pieces[0]!;
    expect(piece.tagName.toLowerCase()).toBe('svg');
    expect(piece.getAttribute('aria-hidden')).toBe('true');
    expect(String(piece.getAttribute('class'))).toContain('max-sm:hidden');
    expect(Number(piece.getAttribute('width'))).toBeLessThanOrEqual(96);
    expect(Number(piece.getAttribute('height'))).toBeLessThanOrEqual(34);
    expect(art.centre).toBeFalsy();
  });

  it('moves at most once, twice over and only where motion is welcome', () => {
    const { container } = render(<HeroBand art={art} />);
    const moving = [...container.querySelectorAll('[class*="animate-"]')];
    expect(moving.length).toBeLessThanOrEqual(1);
    for (const el of moving) {
      const cls = String(el.getAttribute('class'));
      expect(cls).toMatch(/motion-safe:animate-/);
      expect(cls).toContain('[animation-iteration-count:2]!');
    }
  });

  it('marks the title with a glyph of its own', () => {
    const { container } = render(<HeroTitleMark art={art} />);
    const mark = container.querySelector('[data-dialog-hero-mark]')!;
    expect(mark.getAttribute('data-dialog-hero-mark')).toBe(art.name);
    expect(mark.querySelector('svg')!.childElementCount).toBeGreaterThan(0);
  });
});

it('gives every art a name of its own', () => {
  expect(new Set(arts.map((a) => a.art.name)).size).toBe(arts.length);
});
