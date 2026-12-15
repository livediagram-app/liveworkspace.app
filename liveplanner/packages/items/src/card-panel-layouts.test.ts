import { describe, expect, it } from 'vitest';
import {
  CARD_PANEL_LAYOUT_DEFAULT,
  CARD_PANEL_LAYOUT_GUIDE,
  CARD_PANEL_LAYOUT_NAMES,
  CARD_PANEL_LAYOUT_HINT,
  CARD_PANEL_LAYOUT_WHEN,
  CARD_PANEL_LAYOUTS,
  cardPanelLayoutNamed,
  cardPanelLayoutOf,
  isCardPanelLayout,
  withCardPanelLayout,
} from './card-panel-layouts';
import { ITEM_TYPES, type ItemTypeDef } from './item-types';
import { ITEM_TYPE_CATALOGUE_VERSION, validateItemTypeCatalogue } from './type-catalogue';
import { applyCardTypeChanges } from './type-changes';
import { READY_MADE_CARD_TYPES } from './brought-types';
import { checkPlanDraft, planDraftChanges, planDraftRequest, readPlanDraft } from './plan-draft';

// docs/specs/026-plan/item-types.md "Card layouts".
const TASK: ItemTypeDef = ITEM_TYPES[1];
const read = (types: readonly unknown[], newerFields?: 'keep' | 'refuse') =>
  validateItemTypeCatalogue(
    { version: ITEM_TYPE_CATALOGUE_VERSION, types },
    newerFields ? { newerFields } : {},
  );

describe('the four card layouts', () => {
  it('names each, says when it suits, and defaults to Command Center', () => {
    expect(CARD_PANEL_LAYOUTS).toEqual([
      'command-center',
      'bento-hero',
      'work-conversation',
      'card-story',
    ]);
    expect(CARD_PANEL_LAYOUT_DEFAULT).toBe('command-center');
    expect(Object.values(CARD_PANEL_LAYOUT_NAMES)).toEqual([
      'Command Center',
      'Bento Hero',
      'Work and Conversation',
      'Card Story',
    ]);
    for (const id of CARD_PANEL_LAYOUTS) {
      expect(CARD_PANEL_LAYOUT_WHEN[id].length).toBeGreaterThan(20);
      // The picker's line is the shorter one, a single sentence.
      expect(CARD_PANEL_LAYOUT_HINT[id].length).toBeLessThan(CARD_PANEL_LAYOUT_WHEN[id].length);
      expect(CARD_PANEL_LAYOUT_HINT[id]).toMatch(/^[A-Z].{15,60}\.$/);
      expect(CARD_PANEL_LAYOUT_GUIDE).toContain(`${id} (${CARD_PANEL_LAYOUT_NAMES[id]})`);
    }
    expect(CARD_PANEL_LAYOUT_GUIDE).toContain('hiring');
    expect(CARD_PANEL_LAYOUT_GUIDE).not.toContain(String.fromCharCode(0x2014));
  });

  it('reads a type without one as the default', () => {
    expect(cardPanelLayoutOf(TASK)).toBe('command-center');
    expect(cardPanelLayoutOf({ layout: 'card-story' })).toBe('card-story');
    expect(isCardPanelLayout('bento-hero')).toBe(true);
    expect(isCardPanelLayout('focus-page')).toBe(false);
  });

  it('stores the default as nothing', () => {
    expect(
      withCardPanelLayout({ ...TASK, layout: 'card-story' }, 'command-center'),
    ).not.toHaveProperty('layout');
    expect(withCardPanelLayout(TASK, 'bento-hero').layout).toBe('bento-hero');
  });

  it('knows a layout by its id or its name, in any case and spacing', () => {
    expect(cardPanelLayoutNamed('card-story')).toBe('card-story');
    expect(cardPanelLayoutNamed('Card Story')).toBe('card-story');
    expect(cardPanelLayoutNamed('work & conversation')).toBe('work-conversation');
    expect(cardPanelLayoutNamed('Work and Conversation')).toBe('work-conversation');
    expect(cardPanelLayoutNamed('COMMAND CENTER')).toBe('command-center');
    expect(cardPanelLayoutNamed('Focus Page')).toBeUndefined();
    expect(cardPanelLayoutNamed('')).toBeUndefined();
  });
});

describe('a stored layout', () => {
  it('keeps a layout other than the default and drops the default', () => {
    const ok = read([
      { ...TASK, id: 'a', label: 'A', layout: 'card-story' },
      { ...TASK, id: 'b', label: 'B', layout: 'command-center' },
    ]);
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.catalogue.types[0]!.layout).toBe('card-story');
    expect(ok.catalogue.types[1]).not.toHaveProperty('layout');
  });

  it('reads one it does not know as the default, and a write refuses it', () => {
    const kept = read([{ ...TASK, layout: 'focus-page' }]);
    expect(kept.ok && kept.catalogue.types[0]).not.toHaveProperty('layout');
    expect(read([{ ...TASK, layout: 'focus-page' }], 'refuse')).toEqual({
      ok: false,
      reason: 'types[0].layout',
    });
  });

  it('is an inherited type’s own, never its base’s', () => {
    const base = { ...TASK, id: 'base', label: 'Base', layout: 'bento-hero' };
    const child = { ...TASK, id: 'kid', label: 'Kid', inherits: 'base', layout: 'card-story' };
    const plain = { ...TASK, id: 'plain', label: 'Plain', inherits: 'base' };
    const out = read([base, child, plain]);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.catalogue.types.map((t) => t.layout)).toEqual([
      'bento-hero',
      'card-story',
      undefined,
    ]);
  });

  it('gives the ready-made types a fitting layout, and the five default types none', () => {
    const of = (id: string) => READY_MADE_CARD_TYPES.find((t) => t.id === id)?.layout;
    expect(of('candidate')).toBe('card-story');
    expect(of('ticket')).toBe('work-conversation');
    expect(of('content')).toBe('bento-hero');
    expect(of('bug')).toBeUndefined();
    expect(ITEM_TYPES.every((t) => !('layout' in t))).toBe(true);
  });
});

describe('change_card_types sets the layout', () => {
  const stored = { version: ITEM_TYPE_CATALOGUE_VERSION, types: [TASK] };
  it('on add, by name or id', () => {
    const out = applyCardTypeChanges(
      stored,
      [
        { op: 'add', name: 'Candidate', layout: 'Card Story' },
        { op: 'add', name: 'Ticket', layout: 'work-conversation' },
        { op: 'add', name: 'Bug' },
      ],
      [],
    );
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.catalogue!.types.map((t) => t.layout)).toEqual([
      undefined,
      'card-story',
      'work-conversation',
      undefined,
    ]);
  });

  it('on set, and null puts the default back', () => {
    const set = applyCardTypeChanges(
      stored,
      [{ op: 'set', type: 'Task', layout: 'bento-hero' }],
      [],
    );
    expect(set.ok && set.catalogue!.types[0]!.layout).toBe('bento-hero');
    if (!set.ok) return;
    const back = applyCardTypeChanges(
      set.catalogue,
      [{ op: 'set', type: 'Task', layout: null }],
      [],
    );
    expect(back.ok && back.catalogue!.types[0]).not.toHaveProperty('layout');
  });

  it('refuses a layout there is not, naming the four', () => {
    const out = applyCardTypeChanges(
      stored,
      [{ op: 'set', type: 'Task', layout: 'Focus Page' }],
      [],
    );
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.code).toBe('type_change_invalid');
    expect(out.message).toContain('card-story (Card Story)');
  });
});

describe('Describe a Plan picks a layout', () => {
  const reply = (layout: unknown) => ({
    outcome: 'plan',
    plan: {
      title: 'Hiring',
      columns: ['Applied', 'Interview', 'Offer'],
      cardTypes: [{ name: 'Candidate', glyph: 'person', layout, fields: [] }],
    },
  });

  it('tells the model the four and when each suits', () => {
    const ask = planDraftRequest('A hiring pipeline');
    expect(ask.messages[0]!.content).toContain('card-story (Card Story)');
    const schema = JSON.stringify(ask.response_format);
    expect(schema).toContain('"layout"');
  });

  it('reads the layout it picked, and makes the type with it', () => {
    const out = readPlanDraft(reply('card-story'), 'A hiring pipeline');
    expect('draft' in out && out.draft.cardTypes[0]!.layout).toBe('card-story');
    if (!('draft' in out)) return;
    expect(planDraftChanges(out.draft)[0]).toMatchObject({ layout: 'card-story' });
    const checked = checkPlanDraft(out.draft);
    expect(checked.ok && checked.catalogue?.types[0]!.layout).toBe('card-story');
  });

  it('opens one left out or misnamed as Command Center', () => {
    for (const layout of [undefined, 'focus-page', 7]) {
      const out = readPlanDraft(reply(layout), 'A hiring pipeline');
      expect('draft' in out && out.draft.cardTypes[0]!.layout).toBe('command-center');
    }
  });
});
