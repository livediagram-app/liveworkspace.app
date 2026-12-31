// The looks a section's source allows (docs/specs/050-connected-content/connected-content.md "Cards"): a sheet's rows
// have nothing to tick, so no Template tile, swap or shuffle gives them Reminders; a plan's cards still take it.
import { describe, expect, it } from 'vitest';
import type { SiteSection } from '@livesites/design/site';
import { buildSection, layoutsOf, pickLayout, shownVariant, swapLayout, variantsOf } from './index';

const section = (variant: string, over: object): SiteSection => ({
  ...buildSection(variant),
  pageId: 'p',
  source: {
    kind: 'cards',
    app: 'liveplanner',
    itemId: 'plan1',
    name: 'Team',
    sort: 'board',
    count: 12,
    show: 'grid',
    slots: { title: 'c1' },
    ...over,
  },
});
const sheet = section('cards.connected', { sheet: 's1' });
const cards = section('cards.connected', {});
const REMINDERS = 'cards.checklist';
const ids = (s: SiteSection) => layoutsOf(s).map((v) => v.id);
const spins = Array.from({ length: 200 }, (_, i) => i / 200);

describe('a sheet has no Reminders', () => {
  it('in its layouts, where a plan’s cards have every one', () => {
    expect(ids(sheet)).not.toContain(REMINDERS);
    expect(ids(sheet)).toHaveLength(variantsOf('cards').length - 1);
    expect(ids(cards)).toEqual(variantsOf('cards').map((v) => v.id));
  });

  it('from Shuffle, which still gives it to cards', () => {
    const picks = (s: SiteSection) => new Set(spins.map((r) => pickLayout(s, () => r)));
    expect(picks(sheet)).not.toContain(REMINDERS);
    expect(picks(sheet).size).toBe(variantsOf('cards').length - 2);
    expect(picks(cards)).toContain(REMINDERS);
  });

  it('from Swap Layout, stepping past it or asked for by name', () => {
    expect(swapLayout(sheet, REMINDERS)).toBeNull();
    expect(swapLayout(cards, REMINDERS)!.source).toMatchObject({ show: 'checklist' });
    let at = sheet;
    for (let i = 0; i < 8; i++) {
      at = swapLayout(at)!;
      expect(at.variant).not.toBe(REMINDERS);
    }
  });

  it('though one already set to it is shown as List, and moves on from there', () => {
    const old = section(REMINDERS, { sheet: 's1', show: 'checklist' });
    expect(shownVariant(old)).toBe('cards.list');
    expect(shownVariant(section(REMINDERS, { show: 'checklist' }))).toBe(REMINDERS);
    for (const r of spins) expect(pickLayout(old, () => r)).not.toBe('cards.list');
    expect(swapLayout(old, 'cards.menu')!.source).toMatchObject({ show: 'menu' });
  });
});
