import { describe, expect, it } from 'vitest';
import {
  ELEMENT_FIELD_NAMES,
  layOutPages,
  newFlashcardPage,
  pagesOf,
  type Element,
  type Tab,
} from '@livedocuments/document';
import { buildTemplateTab } from '@livedocuments/templates';
import {
  checkoutFlow,
  fixedIds,
} from '@liveworkspace/edit-operations/testing/document/checkout-flow';
import { applied, lines, refused } from '@liveworkspace/edit-operations/testing/document/outcomes';
import {
  applyEditOperations,
  applyReplace,
  elementFormatText,
  elementKindsText,
  formatResultFooter,
} from './engine';
import type { EditOperation, Fields, ReplaceBody, ReplaceOptions } from './index';

// What this product binds into the shared engine (@liveworkspace/edit-operations/document, whose suites hold the rest).
const options: ReplaceOptions = { tabId: 'new-tab', name: 'Fresh', makeId: fixedIds() };
const themed = (theme: string): Tab => ({ ...checkoutFlow(), theme, font: 'serif' });
const refusal = (body: unknown) => refused(applyReplace(null, body as ReplaceBody, options));
const run = (operations: EditOperation[], tab: Tab = checkoutFlow()) =>
  applyEditOperations(tab, operations, { makeId: fixedIds() });
const rm = (target: string): EditOperation => ({ op: 'rm', target });

describe('the words that name this product', () => {
  it('are its own command, in a footer, a hint and the format', () => {
    const footer = {
      dryRun: false,
      previousRev: 1,
      rev: 2,
      rebasedOver: 0,
      changesetId: 'cs_1',
    } as const;
    expect(formatResultFooter({ ...footer, documentId: 'd', lint: 'lint clean' })).toContain(
      'revert: livedocuments changeset revert d cs_1',
    );
    expect(elementKindsText()).toContain('livedocuments schema <kind>');
    expect(elementFormatText('square')).toContain('square: a shape');
    expect(refusal({ elements: [{ id: 'x', type: 'nothing' }] }).hint).toContain(
      'livedocuments schema',
    );
  });
});

describe('a replace from a template', () => {
  it('lands a written template whole on the tab: its pages and its writing, the tab keeping its own theme', () => {
    const tab = themed('ocean');
    const { tab: next } = applied(applyReplace(tab, { template: 'article' }, options));
    const made = buildTemplateTab('x', 'x', 'article', 'ocean');
    expect(next).toMatchObject({
      id: 'main',
      name: 'Checkout flow',
      theme: 'ocean',
      templateChosen: true,
    });
    expect(next.pages).toEqual(made.pages);
    // The template's writing, by article (its table columns take fresh ids each build).
    expect(Object.keys(next.articles ?? {})).toEqual(Object.keys(made.articles ?? {}));
    expect(Object.keys(next.articles ?? {}).length).toBeGreaterThan(0);
    expect(next.pageDesign).toEqual(made.pageDesign);
  });

  it("takes a tab's old writing away with its pages when the template brings none", () => {
    const written = applied(applyReplace(themed('ocean'), { template: 'article' }, options)).tab;
    const { tab: next } = applied(applyReplace(written, { template: 'slide-deck' }, options));
    expect(next.pages?.every((p) => p.kind === 'slide')).toBe(true);
    expect(next.articles).toBeUndefined();
  });

  it('builds a template with the tab theme', () => {
    const { tab } = applied(applyReplace(themed('ocean'), { template: 'storyboard' }, options));
    expect(tab.elements.length).toBeGreaterThan(0);
    expect(tab.name).toBe('Checkout flow');
  });

  it('builds a template tab whole, with its pages', () => {
    const { tab } = applied(applyReplace(null, { template: 'slide-deck' }, options));
    expect(tab).toMatchObject({ id: 'new-tab', templateChosen: true });
    expect(tab.pages?.length).toBeGreaterThan(0);
  });

  it('names the templates for an unknown one', () => {
    const rejection = refusal({ template: 'nope' });
    expect(rejection.details).toEqual(['template="nope": not a template']);
    expect(rejection.hint).toContain('slide-deck');
    expect(refusal({ template: 7 }).code).toBe('invalid_value');
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "A closed shape can hold things too".
describe('the container field', () => {
  it('is listed for the closed kinds only', () => {
    for (const kind of ['square', 'circle'])
      expect(elementFormatText(kind), kind).toContain('container');
    expect(elementFormatText('stack')).not.toMatch(/\bcontainer\b/);
    expect(ELEMENT_FIELD_NAMES.shape).toContain('container');
  });
});

// docs/specs/007-editor/flashcards.md "Text only".
describe('flashcards', () => {
  const stack = (): Tab => ({ ...checkoutFlow(), pages: [newFlashcardPage('c1', 'f1')] });
  const card = () => layOutPages(pagesOf(stack()))[0]!.rect;
  const added = (id: string, at: object): EditOperation => ({
    op: 'add',
    element: { id, type: 'shape', shape: 'square', width: 140, height: 60, ...at },
  });

  it('refuses an element added onto a card as text_only', () => {
    const r = card();
    expect(refused(run([added('pic', { x: r.x + 100, y: r.y + 100 })], stack()))).toEqual({
      code: 'text_only',
      details: ['a flashcard holds text only: an element cannot be added or moved onto a card'],
      hint: 'write on the card with write_article, or place it off the cards',
    });
  });

  it('applies an element added off the cards', () => {
    const r = card();
    applied(run([added('aside', { x: r.x + r.width + 400, y: r.y })], stack()));
  });
});

// docs/specs/011-theme/page-designs.md "Backdrop per text box": agents pin a text's plate On or Off, or free it.
describe('a text backdrop', () => {
  const box = { x: 0, y: 0, width: 200, height: 40 };
  const text = { id: 't1', type: 'text', label: 'Hi', ...box } as Element;
  const square = { id: 'n1', type: 'shape', shape: 'square', label: 'A', ...box } as Element;
  const set = (el: Element, fields: Fields) =>
    run([{ op: 'set', target: el.id, fields }], { id: 't', name: 'T', elements: [el] });
  const next = (el: Element, fields: Fields) => applied(set(el, fields)).tab.elements[0]!;

  it('writes on and off onto a text, and null frees it to follow the guard', () => {
    expect(next(text, { backdrop: 'on' })).toMatchObject({ backdrop: 'on' });
    const pinned = next(text, { backdrop: 'off' });
    expect(pinned).toMatchObject({ backdrop: 'off' });
    expect('backdrop' in next(pinned, { backdrop: null })).toBe(false);
  });

  it('refuses a value off its list, naming the two, and the field on another kind', () => {
    const out = refused(set(text, { backdrop: 'auto' }));
    expect(out.code).toBe('invalid_value');
    expect(out.hint).toContain('backdrop takes on, off');
    expect(refused(set(square, { backdrop: 'on' })).code).toBe('unknown_field');
  });
});

// docs/specs/024-agents/edit-operations.md: rm of a container takes what it holds, as the editors' Delete does.
describe('rm of a container', () => {
  const box = (id: string, shape: string, x: number, w: number, extra: object = {}): Element =>
    ({ id, type: 'shape', shape, x, y: x, width: w, height: w, label: id, ...extra }) as Element;
  const tab = (...elements: Element[]): Tab => ({ id: 't', name: 'T', elements });
  const board = (extra: object = {}) =>
    tab(
      box('outer', 'stack', 0, 600, extra),
      box('panel', 'square', 20, 300, { container: true }),
      box('item', 'square', 40, 20),
      box('away', 'square', 900, 20),
    );

  it('takes nested containers and their contents once, naming the holder', () => {
    const outcome = run([rm('outer')], board());
    expect(applied(outcome).tab.elements.map((el) => el.id)).toEqual(['away']);
    expect(lines(outcome)).toEqual([
      '- outer  stack "outer"',
      '- panel  square "panel" (held by outer)',
      '- item  square "item" (held by outer)',
    ]);
  });

  it('leaves a locked member where it is', () => {
    const t = board();
    const locked = {
      ...t,
      elements: t.elements.map((el) => (el.id === 'item' ? { ...el, locked: true } : el)),
    };
    expect(applied(run([rm('outer')], locked)).tab.elements.map((el) => el.id)).toEqual([
      'item',
      'away',
    ]);
  });

  it('takes a container whose list still names an element an earlier operation removed', () => {
    const outcome = run([rm('away'), rm('outer')], board());
    expect(applied(outcome).tab.elements).toEqual([]);
  });

  it('refuses when a member it takes pulls a locked arrow', () => {
    const tied: Element = {
      id: 'tie',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'item', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'away', anchor: 'w' },
      locked: true,
    };
    const t = board();
    expect(refused(run([rm('outer')], { ...t, elements: [...t.elements, tied] })).details[1]).toBe(
      '  tie  arrow item→away (element)',
    );
  });

  it('removes a plain shape alone', () => {
    const outcome = run([rm('item')], board());
    expect(applied(outcome).tab.elements.map((el) => el.id)).toEqual(['outer', 'panel', 'away']);
  });
});
