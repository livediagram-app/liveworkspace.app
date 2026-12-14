// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { ITEM_TYPES, presetSetup, type ItemTypeDef } from '@liveplanner/items';
import { PresetArt } from './PresetArt';
import { FIXED_PRESET_IDS, boardPresets, type PresetArtKind } from './board-presets';

// docs/specs/026-plan/plan-board.md "Configure": every preset has a drawing of its own, distinct at a glance, in
// colour on the hero's tokens, decorative and as light to load as a few shapes.

afterEach(cleanup);

const KINDS: readonly PresetArtKind[] = [
  ...FIXED_PRESET_IDS,
  'field-lanes',
  'field-number',
  'field-date',
];

const drawn = (id: PresetArtKind) => {
  const { container } = render(<PresetArt id={id} />);
  const svg = container.querySelector('svg')!;
  const markup = svg.innerHTML;
  cleanup();
  return { svg, markup };
};

describe('PresetArt', () => {
  it('gives every preset id a drawing of its own, unlike any other', () => {
    const seen = new Map<string, PresetArtKind>();
    for (const id of KINDS) {
      const { markup } = drawn(id);
      expect(seen.get(markup), `${id} draws as ${seen.get(markup)} does`).toBeUndefined();
      seen.set(markup, id);
    }
    expect(seen.size).toBe(KINDS.length);
  });

  it('is decorative, on the hero tokens, in hues with their dark pairs', () => {
    for (const id of KINDS) {
      const { svg, markup } = drawn(id);
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('data-preset-art')).toBe(id);
      expect(svg.getAttribute('style')).toContain('--hero-paper');
      expect(svg.getAttribute('class')).toContain('dark:[color-scheme:dark]');
      // Colour: at least one hue from the palette, every one paired for dark.
      const hues = [...markup.matchAll(/class="(text-[a-z]+-\d+) (dark:text-[a-z]+-\d+)"/g)];
      expect(hues.length, id).toBeGreaterThan(0);
      expect(markup).not.toMatch(/class="text-[a-z]+-\d+"/);
      // Nothing to fetch, and small.
      expect(markup).not.toMatch(/<image|href=|<foreignObject/);
      expect(markup.length, id).toBeLessThan(6000);
    }
  });

  it('draws each fixed preset by its own id, every one of them reachable', () => {
    const task = ITEM_TYPES.find((t) => t.id === 'task')!;
    const only = (field: string, id = `t-${field}`): ItemTypeDef => ({
      ...task,
      id,
      fields: ['title', 'status', field] as ItemTypeDef['fields'],
    });
    const setup = { ...presetSetup('kanban'), addTypes: undefined };
    const offered = new Map<string, string>();
    // A type per field, so each board's few presets fit under the cap; two types for By Card Type.
    const boards: ItemTypeDef[][] = [
      ...['assignee', 'priority', 'due', 'labels', 'estimate', 'start'].map((f) => [only(f)]),
      [only('due'), only('labels')],
    ];
    for (const types of boards)
      for (const p of boardPresets(setup, types, [])) offered.set(p.id, p.art);
    for (const id of FIXED_PRESET_IDS) expect(offered.get(id), id).toBe(id);
  });
});
