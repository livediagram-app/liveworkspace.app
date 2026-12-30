import { describe, expect, it } from 'vitest';
import { buildTemplateTab, TEMPLATES } from '@liveknowledge/templates';
import type { Element } from '@liveknowledge/document';
import { applyEditOperations, parseEditOperations } from '@liveknowledge/edit-operations';
import { lint, of, tabOf } from '@liveworkspace/diagram-lint/testing/document-build';

// Templates are the editor's own drawings: none of them should draw an error.
describe('templates', () => {
  it.each(TEMPLATES.map((t) => t.kind))('%s lints with no errors', (kind) => {
    const report = lint(buildTemplateTab('t', 'T', kind));
    expect(report.findings.filter((f) => f.severity === 'error')).toEqual([]);
  });

  // Their text fits its box and never prints over other text: an agent starts from these, and a template that
  // overflows as made reads as the agent's mistake (a sketchnote's heading over its big idea).
  it.each(TEMPLATES.map((t) => t.kind))('%s draws no text over its box or other text', (kind) => {
    const report = lint(buildTemplateTab('t', 'T', kind));
    expect(report.findings.filter((f) => f.code === 'text-overflow')).toEqual([]);
  });
});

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

describe('the advice for a text printed over another', () => {
  it('advises a move that clears lines running far past their box', () => {
    const tall = text('a', 0, 0, 'one\ntwo\nthree\nfour\nfive\nsix', {
      textSize: 'lg',
      textAlignY: 'top',
    });
    const tab = { id: 't', name: 'T', elements: [tall, text('b', 0, 60, 'Two')] };
    const over = (elements: Element[]) =>
      of(lint(tabOf(...elements)), 'text-overflow').filter((f) => /prints over/.test(f.message));
    const [found] = over(tab.elements);
    expect(found!.fix).toMatch(/^move \S+ below:\S+ gap:\d+$/);
    const parsed = parseEditOperations(found!.fix);
    if ('errors' in parsed) throw new Error(found!.fix);
    const moved = applyEditOperations(tab, parsed.operations);
    if ('errors' in moved) throw new Error(found!.fix);
    expect(over(moved.tab.elements)).toEqual([]);
  });
});
