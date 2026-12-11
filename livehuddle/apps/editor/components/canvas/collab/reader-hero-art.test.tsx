// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HeroBand, HeroTitleMark, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import { calendarWallHeroArt } from './CalendarWallHeroArt';
import { moonMailHeroArt } from './MoonMailHeroArt';
import { noticeBoardHeroArt } from './NoticeBoardHeroArt';
import { readerHeroArt } from './ReaderHeroArt';
import { roomSignHeroArt } from './RoomSignHeroArt';
import { suggestionBoxHeroArt } from './SuggestionBoxHeroArt';

// The light readers' art (docs/specs/008-canvas/avatar-mode.md "The reader"; Work Tracker 1706), each piece its own
// drawing, held to the rules the shared folder's art is held to
// (liveworkspace/docs/specs/004-index/dialog-hero-header.md "Art").
const arts: { file: string; art: HeroArt }[] = [
  { file: 'NoticeBoardHeroArt.tsx', art: noticeBoardHeroArt },
  { file: 'CalendarWallHeroArt.tsx', art: calendarWallHeroArt },
  { file: 'RoomSignHeroArt.tsx', art: roomSignHeroArt },
  { file: 'MoonMailHeroArt.tsx', art: moonMailHeroArt },
  { file: 'SuggestionBoxHeroArt.tsx', art: suggestionBoxHeroArt },
  { file: 'ReaderHeroArt.tsx', art: readerHeroArt },
];

describe.each(arts.map((a) => ({ ...a, name: a.art.name })))('$name', ({ file, art }) => {
  it('paints only in the tokens, fetches nothing and uses no filter', () => {
    const source = readFileSync(join(import.meta.dirname, file), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(rgb|hsl|oklch)\(/);
    expect(source).not.toMatch(/<image\b|<img\b|url\(|href=/);
    expect(source).not.toMatch(/\bfilter\b|blur\(|drop-shadow/);
  });

  it('draws a texture and one corner piece, shown from `sm`, hidden from assistive tech', () => {
    const { container } = render(<HeroBand art={art} />);
    const band = container.querySelector<HTMLElement>('[data-dialog-hero-art]')!;
    expect(band.getAttribute('data-dialog-hero-art')).toBe(art.name);
    expect(band.style.backgroundImage).toContain('gradient');
    const pieces = [...band.children];
    expect(pieces).toHaveLength(1);
    expect(pieces[0]!.getAttribute('aria-hidden')).toBe('true');
    expect(String(pieces[0]!.getAttribute('class'))).toContain('max-sm:hidden');
    expect(Number(pieces[0]!.getAttribute('width'))).toBeLessThanOrEqual(96);
    expect(art.centre).toBeFalsy();
  });

  it('moves once, only where motion is welcome, twice over', () => {
    const { container } = render(<HeroBand art={art} />);
    const moving = [...container.querySelectorAll('[class*="animate-"]')];
    expect(moving).toHaveLength(1);
    expect(String(moving[0]!.getAttribute('class'))).toMatch(/motion-safe:animate-/);
    expect(String(moving[0]!.getAttribute('class'))).toContain('[animation-iteration-count:2]!');
  });

  it('marks the title with a glyph of its own', () => {
    const { container } = render(<HeroTitleMark art={art} />);
    const mark = container.querySelector('[data-dialog-hero-mark]')!;
    expect(mark.getAttribute('data-dialog-hero-mark')).toBe(art.name);
    expect(mark.querySelector('svg')!.childElementCount).toBeGreaterThan(0);
  });
});

it('gives every reader a name of its own', () => {
  expect(new Set(arts.map((a) => a.art.name)).size).toBe(arts.length);
});
