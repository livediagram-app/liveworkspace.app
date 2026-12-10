import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  CARD_PREVIEW_FIELDS_MAX,
  CARD_PREVIEW_LABELS_MAX,
  CARD_PREVIEW_TEXT_MAX,
  CARD_PREVIEW_VALUE_MAX,
  cardPreviewOf,
  cardPreviewText,
} from './card-preview';
import { ITEM_TYPES, type CustomFieldDef, type Item, type ItemTypeDef } from '@liveplanner/items';
import { PRIORITY_COLOURS, labelColour } from './plan-palette';

// The Inbox's card picture (docs/specs/026-plan/items.md "In the Inbox"): what the card's Detailed face shows, as
// text, and nothing it hides.

const person = { id: 'p1', name: 'Ada', color: '#2563eb' };
const card = (fields: Item['fields'], type = 'wi', key = 1592): Item => ({
  id: 'c1',
  type,
  key,
  rank: 'a',
  fields,
  rev: 1,
  createdAt: 1,
  updatedAt: 1,
  createdBy: person,
  updatedBy: person,
});

const app: CustomFieldDef = {
  id: 'f-app',
  label: 'App',
  kind: 'multichoice',
  options: ['liveworkspace', 'liveplanner'],
};
const secret: CustomFieldDef = { id: 'f-secret', label: 'Secret', kind: 'text' };
const parent: CustomFieldDef = { id: 'parent', label: 'Parent', kind: 'card' };

const workItem = (over: Partial<ItemTypeDef> = {}): ItemTypeDef => ({
  id: 'wi',
  label: 'Work Item',
  newTitle: 'New work item',
  glyph: 'task',
  color: '#7c3aed',
  prefix: 'WI',
  fields: ['title', 'description', 'status', 'priority', 'assignee', 'labels', 'f-app', 'parent'],
  custom: [app, secret, parent],
  display: {
    detailed: {
      head: ['type', 'key'],
      headEnd: ['priority'],
      body: ['description', 'f-app', 'parent', 'labels'],
      footEnd: ['assignee'],
    },
  },
  ...over,
});

describe('cardPreviewOf', () => {
  it('answers what the Detailed face shows: number, type, priority, description, fields, labels, assignee', () => {
    const p = cardPreviewOf(
      card({
        title: 'Inbox picture shows the card',
        description: '## Problem\nThe **board** shows, not [the card](https://x.test).',
        priority: 'high',
        labels: ['inbox', 'ui'],
        assignee: person,
        'f-app': ['liveworkspace', 'liveplanner'],
        'f-secret': 'not on the face',
        parent: 'c0',
      }),
      [workItem()],
    );
    expect(p).toEqual({
      ref: 'WI-1592',
      title: 'Inbox picture shows the card',
      type: { id: 'wi', label: 'Work Item', color: '#7c3aed', glyph: 'task' },
      priority: { level: 'high', label: 'High', color: PRIORITY_COLOURS.high },
      description: 'Problem The board shows, not the card.',
      fields: [{ label: 'App', value: 'liveworkspace, liveplanner' }],
      labels: [
        { name: 'inbox', color: labelColour('inbox') },
        { name: 'ui', color: labelColour('ui') },
      ],
      assignee: { name: 'Ada', color: '#2563eb' },
    });
  });

  it('leaves off every part the type’s Detailed face leaves off', () => {
    const plain = workItem({ display: { detailed: { head: ['type', 'key'], body: [] } } });
    const p = cardPreviewOf(
      card({
        title: 'Quiet',
        description: 'Private notes',
        priority: 'urgent',
        labels: ['x'],
        assignee: person,
        'f-app': ['liveplanner'],
      }),
      [plain],
    );
    expect(p).toMatchObject({
      priority: null,
      description: null,
      fields: [],
      labels: [],
      assignee: null,
    });
  });

  it('reads a card of no number, no title and an unknown type as the fallback type', () => {
    const p = cardPreviewOf(card({}, 'gone', 0), ITEM_TYPES);
    expect(p.ref).toBe('');
    expect(p.title).toBe('Untitled');
    expect(p.type.label).toBe('Item');
  });

  it('skips a bad priority, an empty description and a field with no value', () => {
    const p = cardPreviewOf(card({ title: 't', priority: 'meh', description: '  \n ' }), [
      workItem(),
    ]);
    expect(p.priority).toBeNull();
    expect(p.description).toBeNull();
    expect(p.fields).toEqual([]);
  });

  it('cuts the description, each value, the fields and the labels to their caps', () => {
    const many: CustomFieldDef[] = Array.from({ length: 6 }, (_, i) => ({
      id: `f-n${i}`,
      label: `N${i}`,
      kind: 'text',
    }));
    const type = workItem({
      custom: many,
      display: {
        detailed: { body: ['description', 'labels', ...many.map((m) => m.id as `f-${string}`)] },
      },
    });
    const fields: Item['fields'] = {
      title: 't',
      description: 'word '.repeat(100),
      labels: Array.from({ length: 9 }, (_, i) => `l${i}`),
    };
    for (const m of many) fields[m.id] = 'v'.repeat(200);
    const p = cardPreviewOf(card(fields), [type]);
    expect(p.description!.length).toBeLessThanOrEqual(CARD_PREVIEW_TEXT_MAX);
    expect(p.description!.endsWith('…')).toBe(true);
    expect(p.fields).toHaveLength(CARD_PREVIEW_FIELDS_MAX);
    expect(p.fields[0]!.value).toHaveLength(CARD_PREVIEW_VALUE_MAX);
    expect(p.labels).toHaveLength(CARD_PREVIEW_LABELS_MAX);
  });
});

describe('cardPreviewText', () => {
  it('drops markdown marks, images and list bullets and runs whitespace together', () => {
    expect(cardPreviewText('> quote\n- [x] done\n1. first\n![pic](a.png) `code` ~~old~~')).toBe(
      'quote done first pic code old',
    );
  });

  it('stays linear on a long hostile run', () => {
    const ms = cpuMsOf(() => cardPreviewText(`${'['.repeat(20_000)}${'('.repeat(20_000)}`));
    expect(ms).toBeLessThan(cpuBudgetMs(200));
  });
});
