import { describe, expect, it } from 'vitest';
import {
  BEATS,
  LANDING_SECTION_IDS,
  LANDING_SECTIONS,
  sectionHighlights,
  TILES,
} from './landing-content';

describe('the feature categories', () => {
  it('are one page each', () => {
    expect(LANDING_SECTION_IDS).toEqual([
      'timeline',
      'catchups',
      'performance',
      'reviews',
      'year',
      'journeys',
      'actions',
      'files',
      'sharing',
      'automations',
      'ai-help',
      'assistants',
    ]);
  });

  it('are all on the landing page, as a beat or a tile', () => {
    expect([...BEATS, ...TILES].map((s) => s.id).sort()).toEqual([...LANDING_SECTION_IDS].sort());
  });

  it('name only highlights they have, and picture every card', () => {
    for (const section of LANDING_SECTIONS) {
      expect(sectionHighlights(section).length, section.id).toBeGreaterThanOrEqual(3);
      for (const item of section.items) expect(item.art, item.title).toBeTruthy();
    }
  });

  it('throw on a highlight no card has', () => {
    expect(() => sectionHighlights({ ...LANDING_SECTIONS[0]!, highlights: ['Nothing'] })).toThrow(
      /unknown feature/,
    );
  });
});
