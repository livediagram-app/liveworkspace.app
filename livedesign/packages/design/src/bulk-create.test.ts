// Bulk Create's pure edits (docs/specs/007-editor/bulk-create.md "2. Fields", "A run", "Values into fields").
import { describe, expect, it } from 'vitest';
import {
  bulkFieldSet,
  bulkFieldsOf,
  bulkPageElements,
  bulkPlan,
  bulkRowValues,
  bulkTargets,
  bulkTemplateWithFields,
  withBulkPages,
  withBulkValue,
  type BulkPlan,
} from './bulk-create';
import { fixedBoxOverflows } from './bulk-overflow';
import { layOutPages, MAX_PAGES, nextPageId, pagesOf, type Page } from './page';
import { withDuplicatedPage } from './page-content';
import type { Element, Tab } from './index';

const text = (id: string, x: number, y: number, label: string, extra: object = {}): Element => ({
  id,
  type: 'text',
  x,
  y,
  width: 200,
  height: 40,
  label,
  ...extra,
});
const pic = (id: string, x: number, y: number): Element => ({
  id,
  type: 'image',
  x,
  y,
  width: 100,
  height: 100,
  imageId: 'old',
  naturalWidth: 10,
  naturalHeight: 10,
  crop: { x: 0, y: 0, width: 0.5, height: 0.5 },
});
const shape = (id: string, x: number, y: number, label?: string): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 80,
  height: 80,
  ...(label ? { label } : {}),
});

const a4 = (id: string, extra: Partial<Page> = {}): Page => ({
  id,
  orientation: 'portrait',
  ...extra,
});

// Two A4 pages: p1 holds a title, a name, a picture and an empty box; p2 a box of its own.
const base = (): Tab => {
  const [r1, r2] = layOutPages([a4('p1'), a4('p2')]).map((p) => p.rect);
  return {
    id: 't',
    name: 'T',
    pages: [a4('p1', { name: 'Badge' }), a4('p2')],
    elements: [
      text('name', r1!.x + 40, r1!.y + 200, 'Jane Doe'),
      text('title', r1!.x + 40, r1!.y + 40, 'Welcome'),
      pic('photo', r1!.x + 300, r1!.y + 40),
      shape('plain', r1!.x + 40, r1!.y + 400),
      shape('chip', r1!.x + 200, r1!.y + 400, 'Role'),
      shape('other', r2!.x + 40, r2!.y + 40, 'Elsewhere'),
    ],
  };
};

const tabOf = (out: { tab: Tab } | { refused: string }): Tab => {
  if (!('tab' in out)) throw new Error(`refused ${out.refused}`);
  return out.tab;
};

describe('bulkTargets', () => {
  it('lists the template texts, worded shapes and pictures in reading order', () => {
    expect(bulkTargets(base(), 'p1').map((t) => [t.id, t.kind, t.label])).toEqual([
      ['title', 'text', 'Welcome'],
      ['photo', 'picture', 'Picture'],
      ['name', 'text', 'Jane Doe'],
      ['chip', 'text', 'Role'],
    ]);
  });
});

describe('fields', () => {
  it('sets, replaces and clears a field on the template, one page edit each', () => {
    let tab = tabOf(bulkFieldSet(base(), 'p1', 'name', 'Name'));
    tab = tabOf(bulkFieldSet(tab, 'p1', 'photo', 'Photo'));
    expect(pagesOf(tab)[0]!.bulkFields).toEqual({ name: 'Name', photo: 'Photo' });
    expect(bulkTemplateWithFields(tab)).toBe('p1');
    tab = tabOf(bulkFieldSet(tab, 'p1', 'name', 'Full name'));
    expect(bulkFieldsOf(tab, 'p1')).toEqual({ name: 'Full name', photo: 'Photo' });
    tab = tabOf(bulkFieldSet(tab, 'p1', 'name', null));
    tab = tabOf(bulkFieldSet(tab, 'p1', 'photo', null));
    expect(pagesOf(tab)[0]!.bulkFields).toBeUndefined();
    expect(bulkTemplateWithFields(tab)).toBeNull();
    // The template's elements never change.
    expect(tab.elements).toEqual(base().elements);
  });

  it('answers the same tab when nothing changes, and refuses an unknown or locked page', () => {
    const tab = tabOf(bulkFieldSet(base(), 'p1', 'name', 'Name'));
    expect(tabOf(bulkFieldSet(tab, 'p1', 'name', 'Name'))).toBe(tab);
    expect(bulkFieldSet(tab, 'nope', 'name', 'Name')).toEqual({ refused: 'unknown_page' });
    const locked = { ...tab, pages: [a4('p1', { locked: true }), a4('p2')] };
    expect(bulkFieldSet(locked, 'p1', 'name', 'Name')).toEqual({ refused: 'locked' });
  });

  it('drops a field whose element left the page', () => {
    const tab = tabOf(bulkFieldSet(base(), 'p1', 'name', 'Name'));
    const gone = { ...tab, elements: tab.elements.filter((e) => e.id !== 'name') };
    expect(bulkFieldsOf(gone, 'p1')).toEqual({});
  });

  it('keeps fields through a read and leaves them off a duplicate', () => {
    const tab = tabOf(bulkFieldSet(base(), 'p1', 'name', 'Name'));
    const page = pagesOf(tab)[0]!;
    const stored = {
      pages: [
        JSON.parse(JSON.stringify(page)),
        { id: 'b', orientation: 'portrait', bulkFields: { x: 7, '': 'A' } },
      ],
    };
    expect(pagesOf(stored).map((p) => p.bulkFields)).toEqual([{ name: 'Name' }, undefined]);
    const dup = withDuplicatedPage(tab, 'p1', 'copy');
    expect(JSON.parse(JSON.stringify(dup.pages[1]))).not.toHaveProperty('bulkFields');
  });
});

describe('screen links on a copied page', () => {
  const linked = (): Tab => ({
    ...base(),
    elements: base().elements.map((el, i) =>
      i > 1 ? el : { ...el, link: { kind: 'page', pageId: i ? 'elsewhere' : 'p1' } },
    ),
  });
  const targets = (els: readonly Element[]) =>
    els.flatMap((el) => (el.link?.kind === 'page' ? [el.link.pageId] : []));

  it('a link to the page itself goes to the duplicate, one to another screen stays', () => {
    const tab = linked();
    const dup = withDuplicatedPage(tab, 'p1', 'copy');
    expect(targets(dup.elements.slice(tab.elements.length))).toEqual(['copy', 'elsewhere']);
    expect(targets(dup.elements.slice(0, tab.elements.length))).toEqual(['p1', 'elsewhere']);
  });

  it('a made page’s link to the template goes to the made page', () => {
    let n = 0;
    const plan = bulkPlan(linked(), 'p1', ['A', 'B'], () => `made-${++n}`);
    if ('refused' in plan) throw new Error(plan.refused);
    expect(plan.made.map((m) => targets(bulkPageElements(plan, m, new Map()).elements))).toEqual([
      ['made-1', 'elsewhere'],
      ['made-2', 'elsewhere'],
    ]);
  });
});

describe('a run', () => {
  const ids = () => {
    let n = 0;
    return () => `made-${++n}`;
  };
  const planOf = (tab: Tab, names: string[]): BulkPlan => {
    const plan = bulkPlan(tab, 'p1', names, ids());
    if ('refused' in plan) throw new Error(plan.refused);
    return plan;
  };

  it('adds a page per row right after the template, named from the row, the later pages moving along', () => {
    const tab = base();
    const plan = planOf(tab, ['Ana Lopez', '  ', `${'x'.repeat(80)}`]);
    const out = withBulkPages(
      tab,
      plan,
      plan.made.map(() => []),
    );
    const pages = pagesOf(out);
    expect(pages.map((p) => p.id)).toEqual(['p1', 'made-1', 'made-2', 'made-3', 'p2']);
    expect(pages[1]!.name).toBe('Ana Lopez');
    expect(pages[2]!.name).toBeUndefined();
    expect(pages[3]!.name!.length).toBeLessThanOrEqual(60);
    // The template is never changed, and nothing it holds is copied onto the made pages' records.
    expect(pages[0]).toEqual(pagesOf(tab)[0]);
    const other = out.elements.find((e) => e.id === 'other')!;
    expect(layOutPages(pages).find((p) => p.id === 'p2')!.rect.x).toBeLessThan(
      (other as { x: number }).x,
    );
  });

  it('copies the template less its lock, name and fields', () => {
    const tab = tabOf(bulkFieldSet(base(), 'p1', 'name', 'Name'));
    const locked = {
      ...tab,
      pages: pagesOf(tab).map((p, i) => (i === 0 ? { ...p, locked: true as const } : p)),
    };
    const plan = planOf(locked, ['Ana']);
    expect(plan.pages[1]).toEqual({ id: 'made-1', orientation: 'portrait', name: 'Ana' });
  });

  it('refuses an unknown template, a photo page and past MAX_PAGES', () => {
    expect(bulkPlan(base(), 'nope', ['a'], nextPageIdOf)).toEqual({ refused: 'unknown_page' });
    const photo = { ...base(), pages: [a4('p1', { kind: 'photo', size: 'photo' })] };
    expect(bulkPlan(photo, 'p1', ['a'], nextPageIdOf)).toEqual({ refused: 'kind_not_offered' });
    expect(
      bulkPlan(
        base(),
        'p1',
        Array.from({ length: MAX_PAGES - 1 }, () => 'a'),
        nextPageIdOf,
      ),
    ).toEqual({
      refused: 'page_limit',
    });
  });

  it('puts each row values into a copy of the template on its own page, in paint order', () => {
    const tab = tabOf(
      bulkFieldSet(tabOf(bulkFieldSet(base(), 'p1', 'name', 'Name')), 'p1', 'photo', 'Photo'),
    );
    const plan = planOf(tab, ['Ana', 'Bo']);
    const fields = bulkFieldsOf(tab, 'p1');
    const targets = bulkTargets(tab, 'p1');
    const columns = ['Name', 'Photo'];
    const pictures = new Map([
      ['https://x.test/a.png', { imageId: 'img-a', naturalWidth: 640, naturalHeight: 480 }],
    ]);
    const rows = [
      ['Ana', 'https://x.test/a.png'],
      ['Bo', 'https://x.test/missing.png'],
    ];
    const made = rows.map((row, i) =>
      bulkPageElements(plan, plan.made[i]!, bulkRowValues(fields, targets, columns, row, pictures)),
    );
    expect(made[0]!.elements.map((e) => e.type)).toEqual([
      'text',
      'text',
      'image',
      'shape',
      'shape',
    ]);
    const name0 = made[0]!.elements[0] as Element & { label: string; x: number };
    expect(name0.label).toBe('Ana');
    expect(name0.id).not.toBe('name');
    expect(name0.x - (tab.elements[0] as { x: number }).x).toBeCloseTo(plan.made[0]!.dx);
    const pic0 = made[0]!.elements[2] as Element & {
      imageId: string;
      naturalWidth: number;
      crop?: unknown;
    };
    expect([pic0.imageId, pic0.naturalWidth, pic0.crop]).toEqual(['img-a', 640, undefined]);
    // A picture that did not load keeps the template's.
    const pic1 = made[1]!.elements[2] as Element & { imageId: string };
    expect(pic1.imageId).toBe('old');
    const out = withBulkPages(
      tab,
      plan,
      made.map((m) => m.elements),
    );
    expect(out.elements).toHaveLength(tab.elements.length + 10);
    // The template is never changed.
    expect(out.elements.slice(0, 5)).toEqual(tab.elements.slice(0, 5));
  });

  it('leaves a field whose column the data lacks as the template has it', () => {
    const tab = tabOf(bulkFieldSet(base(), 'p1', 'name', 'Missing'));
    const values = bulkRowValues(
      bulkFieldsOf(tab, 'p1'),
      bulkTargets(tab, 'p1'),
      ['Name'],
      ['Ana'],
      new Map(),
    );
    expect(values.size).toBe(0);
  });

  it('reports what a fit says overflowed', () => {
    const tab = tabOf(bulkFieldSet(base(), 'p1', 'name', 'Name'));
    const plan = planOf(tab, ['A very long name']);
    const values = bulkRowValues(
      bulkFieldsOf(tab, 'p1'),
      bulkTargets(tab, 'p1'),
      ['Name'],
      ['A very long name'],
      new Map(),
    );
    const out = bulkPageElements(plan, plan.made[0]!, values, (el) => ({
      el: { ...el, height: 99 } as Element,
      overflows: true,
    }));
    expect(out.overflowed).toEqual(['name']);
    expect((out.elements[0] as { height: number }).height).toBe(99);
  });
});

describe('withBulkValue', () => {
  it('puts words in as plain text, dropping per-range formatting, keeping the element look', () => {
    const el = text('a', 0, 0, 'Old', { richText: [{ text: 'Old', bold: true }], textBold: true });
    expect(withBulkValue(el, { text: 'New' })).toEqual(text('a', 0, 0, 'New', { textBold: true }));
    expect(withBulkValue(shape('s', 0, 0, 'x'), { text: '' })).toMatchObject({ label: '' });
  });

  it('leaves an element of the wrong kind as it is', () => {
    const p = pic('p', 0, 0);
    expect(withBulkValue(p, { text: 'x' })).toBe(p);
    const t = text('t', 0, 0, 'x');
    expect(withBulkValue(t, { picture: { imageId: 'i' } })).toBe(t);
  });

  it('drops the words that described the picture it replaces', () => {
    const el = { ...pic('photo', 0, 0), alt: 'Jane at her desk' } as Element;
    const out = withBulkValue(el, { picture: { imageId: 'new' } });
    expect(out).toMatchObject({ id: 'photo', imageId: 'new' });
    expect('alt' in out).toBe(false);
  });
});

const nextPageIdOf = (taken: ReadonlySet<string>) => nextPageId([...taken].map((id) => a4(id)));

describe('fixedBoxOverflows', () => {
  const box = (label: string, extra: object = {}) =>
    ({ id: 'b', type: 'text', x: 0, y: 0, width: 200, height: 40, label, ...extra }) as const;

  it('takes words that fit, and flags too many lines or a word wider than the box', () => {
    expect(fixedBoxOverflows(box('Jane Doe'))).toBe(false);
    expect(
      fixedBoxOverflows(box('A name long enough to need three or four lines in this box')),
    ).toBe(true);
    expect(fixedBoxOverflows(box('Supercalifragilisticexpialidocious-and-more'))).toBe(true);
  });

  it('never flags a box set to Scale, or an empty one', () => {
    expect(
      fixedBoxOverflows(
        box('A name long enough to need three or four lines', { textSize: 'scale' }),
      ),
    ).toBe(false);
    expect(fixedBoxOverflows(box('  '))).toBe(false);
  });
});
