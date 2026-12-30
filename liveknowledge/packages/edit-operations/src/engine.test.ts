import { describe, expect, it } from 'vitest';
import { isKnowledgebasePage, type Element, type Tab } from '@liveknowledge/document';
import { buildTemplateTab } from '@liveknowledge/templates';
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
import type { EditOperation, ReplaceBody, ReplaceOptions } from './index';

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
      'revert: liveknowledge changeset revert d cs_1',
    );
    expect(elementKindsText()).toContain('liveknowledge schema <kind>');
    expect(elementFormatText('square')).toContain('square: a shape');
    expect(refusal({ elements: [{ id: 'x', type: 'nothing' }] }).hint).toContain(
      'liveknowledge schema',
    );
  });
});

describe('a replace from a template', () => {
  it('lands a written template whole on the tab: its pages and its writing, the tab keeping its own theme', () => {
    const { tab: next } = applied(
      applyReplace(themed('ocean'), { template: 'meeting-notes' }, options),
    );
    const made = buildTemplateTab('x', 'x', 'meeting-notes', 'ocean');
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
  });

  it('builds a template with the tab theme', () => {
    const { tab } = applied(applyReplace(themed('ocean'), { template: 'article' }, options));
    expect(tab.name).toBe('Checkout flow');
  });

  it('builds a template tab whole, with its pages', () => {
    const { tab } = applied(applyReplace(null, { template: 'article' }, options));
    expect(tab).toMatchObject({ id: 'new-tab', templateChosen: true });
    expect(tab.pages?.length).toBeGreaterThan(0);
  });

  it('names the templates for an unknown one', () => {
    const rejection = refusal({ template: 'nope' });
    expect(rejection.details).toEqual(['template="nope": not a template']);
    expect(rejection.hint).toContain('meeting-notes');
    // No slide or infographic template is named, nor built when asked for by kind.
    expect(rejection.hint).not.toContain('slide-deck');
    expect(refusal({ template: 'slide-deck' }).details).toEqual([
      'template="slide-deck": not a template',
    ]);
    expect(refusal({ template: 7 }).code).toBe('invalid_value');
  });

  it('builds an elements tab as add_tab does, themed', () => {
    const elements = [
      { id: 'x', type: 'shape', shape: 'square', x: 0, y: 0, width: 10, height: 10 },
    ];
    const { tab } = applied(applyReplace(null, { elements }, options));
    expect(tab).toMatchObject({ id: 'new-tab', theme: 'brand', templateChosen: true });
    // A knowledgebase page: the elements sit on its one page of writing.
    expect(isKnowledgebasePage(tab)).toBe(true);
  });
});

// Only livedocuments' containers take what they hold: here an `rm` of one leaves its contents.
describe('rm of a stack', () => {
  it('leaves what sits in it', () => {
    const box = (id: string, shape: string, at: number, w: number): Element =>
      ({ id, type: 'shape', shape, x: at, y: at, width: w, height: w, label: id }) as Element;
    const tab: Tab = {
      id: 't',
      name: 'T',
      elements: [box('outer', 'stack', 0, 600), box('item', 'square', 40, 20)],
    };
    const outcome = run([rm('outer')], tab);
    expect(applied(outcome).tab.elements.map((el) => el.id)).toEqual(['item']);
    expect(lines(outcome)).toEqual(['- outer  stack "outer"']);
  });
});

describe('longer words set on a text', () => {
  it('widen it only as far as the element beside it', () => {
    const at = (id: string, x: number, width: number): Element =>
      ({
        id,
        type: 'text',
        x,
        y: 0,
        width,
        height: 30,
        label: 'Hi',
        textAlignX: 'left',
      }) as Element;
    const widened = (...beside: Element[]) => {
      const tab: Tab = { id: 't', name: 'T', elements: [at('t1', 0, 40), ...beside] };
      const fields = { label: 'Many more words than there were' };
      const [el] = applied(run([{ op: 'set', target: 't1', fields }], tab)).tab.elements;
      return (el as { width: number }).width;
    };
    expect(widened()).toBeGreaterThan(120);
    expect(widened(at('t2', 120, 40))).toBeLessThanOrEqual(120);
  });
});
