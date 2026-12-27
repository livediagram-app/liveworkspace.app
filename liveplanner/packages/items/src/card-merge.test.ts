import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, type ItemTypeDef } from './item-types';
import { ALI, SAM, item } from './test-items';
import {
  bothValues,
  mergeCardName,
  mergeKeepPatch,
  mergeLinkPatches,
  mergePatches,
  mergePlanOf,
  readItemMerge,
  type MergeRow,
} from './card-merge';
import { TRASHED_FROM_FIELD, TRASH_STATUS } from './board-model';

// docs/specs/026-plan/items.md "Merging cards".
const bug: ItemTypeDef = {
  id: 'bug',
  label: 'Bug',
  newTitle: 'New bug',
  glyph: 'bug',
  color: '#dc2626',
  fields: [
    'title',
    'description',
    'status',
    'assignee',
    'labels',
    'f-sev',
    'f-steps',
    'f-related',
    'f-total',
  ],
  custom: [
    { id: 'f-sev', label: 'Severity', kind: 'text', required: true },
    { id: 'f-steps', label: 'Steps to Reproduce', kind: 'longtext' },
    {
      id: 'f-related',
      label: 'Related',
      kind: 'card',
      linkType: 'task',
      linkTypes: ['task', 'bug'],
      multiple: true,
    },
    { id: 'f-total', label: 'Total', kind: 'calculated', formula: '1' } as never,
  ],
  excludedStatuses: ['review'],
};
const goal: ItemTypeDef = {
  id: 'goal',
  label: 'Goal',
  newTitle: 'New goal',
  glyph: 'flag',
  color: '#16a34a',
  fields: ['title', 'f-sev', 'f-owner', 'f-tasks'],
  custom: [
    { id: 'f-sev', label: 'Severity', kind: 'number' },
    { id: 'f-owner', label: 'Owner', kind: 'card', linkType: 'project' },
    { id: 'f-tasks', label: 'Tasks', kind: 'card', linkType: 'task', multiple: true },
  ],
};
const shared: ItemTypeDef = {
  id: 'ticket',
  label: 'Ticket',
  newTitle: 'New ticket',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'f-sev', 'f-people', 'f-pics', 'f-pick'],
  custom: [
    { id: 'f-sev', label: 'Severity', kind: 'text', required: true },
    { id: 'f-people', label: 'Helpers', kind: 'person', multiple: true },
    { id: 'f-pics', label: 'Pictures', kind: 'image', multiple: true } as never,
    { id: 'f-pick', label: 'Area', kind: 'multichoice', options: ['A', 'B'] } as never,
  ],
};
const types = [...ITEM_TYPES, bug, goal, shared];
const rowOf = (rows: readonly MergeRow[], field: string) => rows.find((r) => r.field === field);

describe('mergePlanOf', () => {
  it('offers a row for each differing field, folds the matching ones and starts on sensible picks', () => {
    const keep = item({
      title: 'Login fails',
      status: 'todo',
      priority: 'high',
      labels: ['auth'],
      checklist: [{ id: 'c1', text: 'Repro', done: true }],
      assignee: SAM,
    });
    const from = item({
      title: 'Login broken',
      status: 'todo',
      priority: 'high',
      labels: ['Auth', 'ios'],
      checklist: [
        { id: 'c9', text: 'repro', done: false },
        { id: 'c2', text: 'Fix', done: false },
      ],
      description: 'Steps',
      votes: { up: ['x'] },
    });
    const plan = mergePlanOf(keep, from, types, [keep, from]);
    expect(plan.rows.map((r) => r.field)).toEqual([
      'title',
      'description',
      'assignee',
      'checklist',
      'labels',
    ]);
    expect(plan.matching.map((m) => m.field)).toEqual(['status', 'priority']);
    expect(rowOf(plan.rows, 'title')).toMatchObject({ kind: 'text', list: false, initial: 'keep' });
    // Empty on the kept card: the other side starts picked.
    expect(rowOf(plan.rows, 'description')).toMatchObject({
      keep: undefined,
      from: 'Steps',
      initial: 'from',
    });
    // Empty on the merged-away card: the kept value stays.
    expect(rowOf(plan.rows, 'assignee')).toMatchObject({
      kind: 'person',
      from: undefined,
      initial: 'keep',
    });
    // Both filled lists start on Keep Both.
    expect(rowOf(plan.rows, 'labels')).toMatchObject({ list: true, initial: 'both' });
    expect(rowOf(plan.rows, 'checklist')).toMatchObject({ kind: 'checklist', initial: 'both' });
    expect(plan.notCarried).toEqual([]);
  });

  it('says when the cards match field for field', () => {
    const keep = item({ title: 'Same', labels: [] });
    const from = item({ title: 'Same' });
    const plan = mergePlanOf(keep, from, types, [keep, from]);
    expect(plan.rows).toEqual([]);
    expect(plan.matching).toEqual([
      { field: 'title', label: 'Title', kind: 'text', value: 'Same' },
    ]);
  });

  it('marks a description whose formatting alone differs', () => {
    const keep = item({ title: 'A', description: 'x', descriptionRich: [{ t: 'x' }] as never });
    const from = item({
      title: 'A',
      description: 'x',
      descriptionRich: [{ t: 'x', b: true }] as never,
    });
    expect(mergePlanOf(keep, from, types, []).rows.map((r) => r.field)).toEqual(['description']);
  });

  it('offers only the fields both types share with the same kind, and names what the other type would lose', () => {
    const keep = item({ title: 'Task', status: 'todo' });
    const from = item(
      {
        title: 'Bug',
        status: 'review',
        'f-sev': 'S1',
        'f-steps': 'Click',
        'f-total': 1,
        labels: [],
      },
      { type: 'bug' },
    );
    const plan = mergePlanOf(keep, from, types, [keep, from]);
    expect(plan.rows.map((r) => r.field)).toEqual(['title', 'status']);
    // Labels empty, Total calculated: not named as lost.
    expect(plan.notCarried).toEqual(['Severity', 'Steps to Reproduce']);

    // A Goal's number Severity is not a Bug's text Severity.
    const g = item({ title: 'Goal', 'f-sev': 3 }, { type: 'goal' });
    const b = item({ title: 'Bug', 'f-sev': 'S1' }, { type: 'bug' });
    const crossed = mergePlanOf(g, b, types, []);
    expect(crossed.rows.map((r) => r.field)).toEqual(['title']);
    expect(crossed.notCarried).toEqual(['Severity']);
  });

  it('turns the merged-away side off for a status the kept type leaves out, or a required field it leaves empty', () => {
    const keep = item({ title: 'A', status: 'todo', 'f-sev': 'S2' }, { type: 'bug' });
    const from = item({ title: 'A', status: 'review' }, { type: 'bug' });
    const plan = mergePlanOf(keep, from, types, []);
    expect(rowOf(plan.rows, 'status')).toMatchObject({
      fromOff: "Bug cards can't be in that state",
      initial: 'keep',
    });
    expect(rowOf(plan.rows, 'f-sev')).toMatchObject({ fromOff: 'Bug cards need Severity' });
  });

  it('turns Keep Both off past the field limit, saying why', () => {
    const many = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`);
    const keep = item({ title: 'A', labels: many('a', 8) });
    const from = item({ title: 'A', labels: many('b', 8) });
    const row = rowOf(mergePlanOf(keep, from, types, []).rows, 'labels')!;
    expect(row.bothOff).toBe('Together they hold 16 values; a card holds 12');
    expect(row.initial).toBe('keep');
    // A Multichoice holds every one of its options, past a card's 12 labels.
    const a = item({ title: 'A', 'f-pick': many('a', 8) }, { type: 'ticket' });
    const b = item({ title: 'A', 'f-pick': many('b', 8) }, { type: 'ticket' });
    const pick = rowOf(mergePlanOf(a, b, types, []).rows, 'f-pick')!;
    expect(pick).toMatchObject({ initial: 'both' });
    expect(pick.bothOff).toBeUndefined();
  });

  it('reads several people, several pictures, choices and Card fields as lists', () => {
    const keep = item(
      { title: 'A', 'f-sev': 'x', 'f-people': [SAM], 'f-pics': ['p1'], 'f-pick': ['A'] },
      { type: 'ticket' },
    );
    const from = item(
      { title: 'A', 'f-sev': 'x', 'f-people': [ALI], 'f-pics': ['p2'], 'f-pick': ['B'] },
      { type: 'ticket' },
    );
    const plan = mergePlanOf(keep, from, types, []);
    expect(plan.rows.map((r) => [r.field, r.kind, r.list])).toEqual([
      ['f-people', 'people', true],
      ['f-pics', 'images', true],
      ['f-pick', 'labels', true],
    ]);
  });

  it("trims each side's links to the pair before comparing", () => {
    const keep = item({ title: 'A', 'f-sev': 'x' }, { type: 'bug' });
    const from = item({ title: 'A', 'f-sev': 'x' }, { type: 'bug' });
    keep.fields['f-related'] = [from.id];
    from.fields['f-related'] = [keep.id];
    const plan = mergePlanOf(keep, from, types, [keep, from]);
    expect(plan.rows).toEqual([]);
    expect(plan.matching.map((m) => m.field)).toEqual(['title', 'f-sev']);
  });

  it('lists the cards linking to the merged-away card, and whether each can move', () => {
    const keep = item({ title: 'Keep' });
    const from = item({ title: 'From' });
    const linker = item({ title: 'Bug', 'f-related': [from.id, 'other'] }, { type: 'bug' });
    const goalCard = item({ title: 'Goal', 'f-tasks': [from.id] }, { type: 'goal' });
    const projectOwner = item({ title: 'Goal 2', 'f-owner': from.id }, { type: 'goal' });
    const selfLink = item({ title: 'Keep' });
    const plan = mergePlanOf(keep, from, types, [
      goalCard,
      linker,
      keep,
      from,
      projectOwner,
      selfLink,
    ]);
    expect(plan.links.map((l) => [l.card.fields['title'], l.field, l.movable])).toEqual([
      ['Bug', 'f-related', true],
      ['Goal', 'f-tasks', true],
      ['Goal 2', 'f-owner', false],
    ]);
  });

  it('leaves cards in the Trash out of the links it lists, while still moving their links', () => {
    const keep = item({ title: 'Keep' });
    const from = item({ title: 'From' });
    const live = item({ title: 'Live', 'f-related': [from.id] }, { type: 'bug' });
    const binned = item(
      { title: 'Binned', status: TRASH_STATUS, 'f-related': [from.id] },
      { type: 'bug' },
    );
    const all = [keep, from, live, binned];
    expect(mergePlanOf(keep, from, types, all).links.map((l) => l.card.id)).toEqual([live.id]);
    expect(mergeLinkPatches(all, types, from.id, keep).map((p) => p.id)).toEqual([
      live.id,
      binned.id,
    ]);
  });

  it('names the merged-away type’s own filled fields, a Long Text and a Checklist field among them', () => {
    const story: ItemTypeDef = {
      id: 'story',
      label: 'Story',
      newTitle: 'New story',
      glyph: 'story',
      color: '#7c3aed',
      fields: ['title', 'f-acceptance', 'f-tests', 'f-empty'],
      custom: [
        { id: 'f-acceptance', label: 'Acceptance Criteria', kind: 'longtext' },
        { id: 'f-tests', label: 'Test Steps', kind: 'checklist' },
        { id: 'f-empty', label: 'Left Empty', kind: 'checklist' },
      ],
    };
    const keep = item({ title: 'Task' });
    const from = item(
      {
        title: 'Story',
        'f-acceptance': 'Given a list, when offline, then edits queue.',
        'f-tests': [{ id: 't1', text: 'Go offline', done: false }],
        'f-empty': [],
      },
      { type: 'story' },
    );
    expect(mergePlanOf(keep, from, [...types, story], []).notCarried).toEqual([
      'Acceptance Criteria',
      'Test Steps',
    ]);
  });
});

describe('every field kind', () => {
  const kinds: ItemTypeDef = {
    id: 'kinds',
    label: 'Kinds',
    newTitle: 'New',
    glyph: 'task',
    color: '#000',
    fields: [
      'title',
      'attachments',
      'estimate',
      'k-dur',
      'k-time',
      'k-long',
      'k-text',
      'k-check',
      'k-risk',
      'k-num',
      'k-one',
      'k-img',
      'k-votes',
      'k-comments',
      'k-tags',
    ],
    custom: [
      { id: 'k-dur', label: 'Length', kind: 'duration' },
      { id: 'k-time', label: 'Time Spent', kind: 'duration', timeSpent: true },
      { id: 'k-long', label: 'Notes', kind: 'longtext' },
      { id: 'k-text', label: 'Code', kind: 'text' },
      { id: 'k-check', label: 'Steps', kind: 'checklist' },
      { id: 'k-risk', label: 'Risk', kind: 'risk' },
      { id: 'k-num', label: 'Score', kind: 'number' },
      { id: 'k-one', label: 'Owner', kind: 'card', linkType: 'kinds' },
      { id: 'k-img', label: 'Photo', kind: 'image' },
      { id: 'k-votes', label: 'Votes', kind: 'votes' },
      { id: 'k-comments', label: 'Chat', kind: 'comments' },
      { id: 'k-tags', label: 'Tags', kind: 'labels' },
    ] as never,
  };
  const all = [...types, kinds];

  it('draws each kind its own way and never offers time spent, votes or comments', () => {
    const at = (n: number) => ({ id: `a${n}`, name: `${n}.png` });
    const keep = item(
      {
        title: 'A',
        attachments: [at(1)],
        estimate: 1,
        'k-dur': 1,
        'k-time': 1,
        'k-long': 'a',
        'k-text': 'a',
        'k-check': [{ id: 'x', text: 'a' }],
        'k-risk': 'low',
        'k-num': 1,
        'k-one': 'c1',
        'k-img': 'i1',
        'k-votes': 1,
        'k-comments': 1,
        'k-tags': ['a'],
      },
      { type: 'kinds' },
    );
    const from = item(
      {
        title: 'A',
        attachments: [at(2)],
        estimate: 2,
        'k-dur': 2,
        'k-time': 2,
        'k-long': 'b',
        'k-text': 'b',
        'k-check': [{ id: 'y', text: 'b' }],
        'k-risk': 'high',
        'k-num': 2,
        'k-one': 'c2',
        'k-img': 'i2',
        'k-votes': 2,
        'k-comments': 2,
        'k-tags': ['b'],
      },
      { type: 'kinds' },
    );
    const plan = mergePlanOf(keep, from, all, []);
    expect(plan.rows.map((r) => [r.field, r.kind, r.list])).toEqual([
      ['attachments', 'attachments', true],
      ['estimate', 'value', false],
      ['k-dur', 'value', false],
      ['k-long', 'longtext', false],
      ['k-text', 'text', false],
      ['k-check', 'checklist', true],
      ['k-risk', 'priority', false],
      ['k-num', 'value', false],
      ['k-one', 'cards', false],
      ['k-img', 'images', false],
      ['k-tags', 'labels', true],
    ]);
    expect(rowOf(plan.rows, 'estimate')?.label).toBe('Estimate');
  });

  it('names every kind the kept type lacks under Not carried over, but never time spent, votes or comments', () => {
    const from = item(
      {
        title: 'A',
        'k-dur': 2,
        'k-time': 2,
        'k-long': 'b',
        'k-text': 'b',
        'k-check': [{ id: 'y', text: 'b' }],
        'k-risk': 'high',
        'k-num': 2,
        'k-one': 'c2',
        'k-img': 'i2',
        'k-votes': 2,
        'k-comments': 2,
        'k-tags': ['b'],
      },
      { type: 'kinds' },
    );
    const notCarried = mergePlanOf(item({ title: 'Task' }), from, all, []).notCarried;
    expect(notCarried).toEqual(
      expect.arrayContaining([
        'Length',
        'Notes',
        'Code',
        'Steps',
        'Risk',
        'Score',
        'Owner',
        'Photo',
        'Tags',
      ]),
    );
    for (const never of ['Time Spent', 'Votes', 'Chat']) expect(notCarried).not.toContain(never);
  });

  it('says how many pictures or rows are too many, by kind', () => {
    const many = (n: number, p: string) =>
      Array.from({ length: n }, (_, i) => ({ id: `${p}${i}`, name: `${p}${i}` }));
    const keep = item({ title: 'A', attachments: many(12, 'k') }, { type: 'kinds' });
    const from = item({ title: 'A', attachments: many(12, 'f') }, { type: 'kinds' });
    expect(rowOf(mergePlanOf(keep, from, all, []).rows, 'attachments')?.bothOff).toBe(
      'Together they hold 24 pictures; a card holds 20',
    );
  });

  it('moves a single Card link, and drops a single link to the pair', () => {
    const keep = item({ title: 'K' }, { type: 'kinds' });
    const from = item({ title: 'F', 'k-one': keep.id }, { type: 'kinds' });
    keep.fields['k-one'] = from.id;
    const plan = mergePlanOf(keep, from, all, [keep, from]);
    expect(plan.rows).toEqual([expect.objectContaining({ field: 'title' })]);
    const other = item({ title: 'O', 'k-one': from.id }, { type: 'kinds' });
    expect(mergePatches(keep, from, plan, {}, all, [keep, from, other])).toEqual([
      { id: keep.id, patch: { clear: ['k-one'] } },
      { id: from.id, patch: { set: { status: TRASH_STATUS } } },
      { id: other.id, patch: { set: { 'k-one': keep.id } } },
    ]);
  });

  it('reads a card of a type with no custom fields', () => {
    const plain = item({ title: 'P' }, { type: 'note' });
    expect(mergeLinkPatches([plain], types, 'x', plain)).toEqual([]);
  });
});

describe('bothValues', () => {
  it('keeps the kept entries first and drops duplicates by name, text or id', () => {
    expect(bothValues('labels', ['Auth', 'ui'], ['auth', 'ios'])).toEqual(['Auth', 'ui', 'ios']);
    expect(
      bothValues(
        'checklist',
        [{ id: 'a', text: 'Fix', done: true }],
        [
          { id: 'b', text: ' fix ', done: false },
          { id: 'c', text: 'Ship', done: false },
        ],
      ),
    ).toEqual([
      { id: 'a', text: 'Fix', done: true },
      { id: 'c', text: 'Ship', done: false },
    ]);
    expect(bothValues('people', [SAM], [SAM, ALI])).toEqual([SAM, ALI]);
    expect(bothValues('cards', ['k', 'x'], ['x', 'y', 'k'], 'k')).toEqual(['x', 'y']);
    expect(bothValues('value', 'one', undefined)).toEqual(['one']);
    // A card's own rows that say the same all stay; a row on both is held once, with the kept card's tick.
    const row = (text: string, done = false) => ({ text, done });
    expect(
      bothValues(
        'checklist',
        [row('Test', true), row('Test')],
        [row('test'), row('Ship'), row('Ship')],
      ),
    ).toEqual([row('Test', true), row('Test'), row('Ship'), row('Ship')]);
    expect(bothValues('checklist', [[1] as never], [[1] as never])).toEqual([[1]]);
    expect(bothValues('checklist', [{ id: 'z', text: 3 }], [])).toEqual([{ id: 'z', text: 3 }]);
  });

  it('keeps one cover among the attachments, the kept card’s', () => {
    const a = { id: 'a', name: 'a.png', cover: true };
    const b = { id: 'b', name: 'b.png', cover: true };
    expect(bothValues('attachments', [a], [b])).toEqual([a, { id: 'b', name: 'b.png' }]);
    expect(bothValues('attachments', [], [b])).toEqual([b]);
  });
});

describe('mergeKeepPatch', () => {
  it('writes each pick, leaves keep rows alone, and skips picks turned off', () => {
    const keep = item({ title: 'K', description: 'k', labels: ['a'] });
    const from = item({
      title: 'F',
      description: 'f',
      descriptionRich: [{ t: 'f' }] as never,
      labels: ['b'],
      priority: 'low',
    });
    const rows = mergePlanOf(keep, from, types, []).rows;
    expect(
      mergeKeepPatch(keep, from, rows, {
        title: 'keep',
        description: 'from',
        labels: 'both',
        priority: 'from',
      }),
    ).toEqual({
      set: { description: 'f', descriptionRich: [{ t: 'f' }], labels: ['a', 'b'], priority: 'low' },
      clear: [],
    });
    const off: MergeRow[] = [
      {
        field: 'x',
        label: 'X',
        kind: 'value',
        keep: 1,
        from: 2,
        list: false,
        fromOff: 'no',
        initial: 'keep',
      },
      {
        field: 'y',
        label: 'Y',
        kind: 'labels',
        keep: ['a'],
        from: ['b'],
        list: true,
        bothOff: 'no',
        initial: 'keep',
      },
      { field: 'z', label: 'Z', kind: 'value', keep: 1, from: 2, list: false, initial: 'keep' },
    ];
    expect(mergeKeepPatch(keep, from, off, { x: 'from', y: 'both', z: 'both' })).toEqual({
      set: {},
      clear: [],
    });
  });

  it('clears a field picked empty, and a description’s formatting the other side lacks', () => {
    const keep = item({
      title: 'K',
      description: 'k',
      descriptionRich: [{ t: 'k' }] as never,
      assignee: SAM,
    });
    const from = item({ title: 'K', description: 'f' });
    const rows = mergePlanOf(keep, from, types, []).rows;
    expect(mergeKeepPatch(keep, from, rows, { description: 'from', assignee: 'from' })).toEqual({
      set: { description: 'f' },
      clear: ['descriptionRich', 'assignee'],
    });
  });

  it('takes the other card’s links without the pair', () => {
    const keep = item({ title: 'K', 'f-sev': 'x', 'f-related': ['a'] }, { type: 'bug' });
    const from = item({ title: 'K', 'f-sev': 'x' }, { type: 'bug' });
    from.fields['f-related'] = [keep.id, 'b'];
    const rows = mergePlanOf(keep, from, types, []).rows;
    expect(mergeKeepPatch(keep, from, rows, { 'f-related': 'from' }).set).toEqual({
      'f-related': ['b'],
    });
  });
});

describe('mergeLinkPatches and mergePatches', () => {
  it('points every movable link at the kept card, once, and drops the kept card’s own', () => {
    const keep = item({ title: 'Keep', 'f-sev': 'x' }, { type: 'bug' });
    const from = item({ title: 'From', 'f-sev': 'x' }, { type: 'bug' });
    keep.fields['f-related'] = [from.id, 'z'];
    const both = item(
      { title: 'Both', 'f-sev': 'x', 'f-related': [from.id, keep.id] },
      { type: 'bug' },
    );
    const onlySelf = item({ title: 'Self', 'f-sev': 'x' }, { type: 'bug' });
    onlySelf.fields['f-related'] = [from.id];
    const single = item({ title: 'Single', 'f-owner': from.id }, { type: 'goal' });
    const parentOf = item({ title: 'Child', parent: from.id });
    const patches = mergeLinkPatches(
      [from, keep, both, onlySelf, single, parentOf],
      types,
      from.id,
      keep,
      new Set([parentOf.id]),
    );
    expect(patches).toEqual([
      { id: keep.id, patch: { set: { 'f-related': ['z'] } } },
      { id: both.id, patch: { set: { 'f-related': [keep.id] } } },
      { id: onlySelf.id, patch: { set: { 'f-related': [keep.id] } } },
    ]);
    // A kept card whose only link was to the merged-away card loses the field.
    const lone = item({ title: 'Lone', 'f-sev': 'x' }, { type: 'bug' });
    lone.fields['f-related'] = [from.id];
    expect(mergeLinkPatches([lone], types, from.id, lone)).toEqual([
      { id: lone.id, patch: { clear: ['f-related'] } },
    ]);
    // A single Card field taking the kept type is set to the kept card's id.
    const projectKeep = item({ title: 'P' }, { type: 'project' });
    expect(mergeLinkPatches([single], types, from.id, projectKeep)).toEqual([
      { id: single.id, patch: { set: { 'f-owner': projectKeep.id } } },
    ]);
  });

  it('writes the kept card, then the merged-away card to the Trash, then the moved links', () => {
    const keep = item({ title: 'Keep', 'f-sev': 'x' }, { type: 'bug' });
    const from = item({ title: 'From', 'f-sev': 'x', status: 'doing' }, { type: 'bug' });
    keep.fields['status'] = 'doing';
    keep.fields['f-related'] = [from.id];
    const other = item({ title: 'Other', 'f-sev': 'x', 'f-related': [from.id] }, { type: 'bug' });
    const plan = mergePlanOf(keep, from, types, [keep, from, other]);
    const patches = mergePatches(keep, from, plan, { title: 'from' }, types, [keep, from, other]);
    expect(patches).toEqual([
      { id: keep.id, patch: { set: { title: 'From' }, clear: ['f-related'] } },
      { id: from.id, patch: { set: { status: TRASH_STATUS, [TRASHED_FROM_FIELD]: 'doing' } } },
      { id: other.id, patch: { set: { 'f-related': [keep.id] } } },
    ]);
  });

  it('writes nothing to a kept card that takes nothing, and keeps no Trash place for a card without a status', () => {
    const keep = item({ title: 'Same' }, { type: 'goal' });
    const from = item({ title: 'Same' }, { type: 'goal' });
    expect(mergePatches(keep, from, mergePlanOf(keep, from, types, []), {}, types, [])).toEqual([
      { id: from.id, patch: { set: { status: TRASH_STATUS } } },
    ]);
  });

  it('lets a picked value win over the self-link removal of the same field', () => {
    const keep = item({ title: 'K', 'f-sev': 'x' }, { type: 'bug' });
    const from = item({ title: 'K', 'f-sev': 'x', 'f-related': ['b'] }, { type: 'bug' });
    keep.fields['f-related'] = [from.id];
    const plan = mergePlanOf(keep, from, types, [keep, from]);
    expect(mergePatches(keep, from, plan, { 'f-related': 'from' }, types, [keep, from])[0]).toEqual(
      {
        id: keep.id,
        patch: { set: { 'f-related': ['b'] } },
      },
    );
  });
});

describe('merge names and the write marker', () => {
  it('names a card by number and title, cut to 80 characters', () => {
    expect(mergeCardName('TSK-12', item({ title: 'x'.repeat(90) }))).toEqual({
      ref: 'TSK-12',
      title: 'x'.repeat(80),
    });
  });

  it('reads a merge marker, refusing anything but two different ids', () => {
    expect(readItemMerge(undefined)).toBeNull();
    expect(readItemMerge({ keep: 'a', from: 'b' })).toEqual({ keep: 'a', from: 'b' });
    for (const bad of [
      null,
      'a',
      { keep: 'a' },
      { keep: 'a', from: 'a' },
      { keep: '', from: 'b' },
      { keep: 1, from: 'b' },
    ])
      expect(readItemMerge(bad)).toBe('invalid');
  });
});
