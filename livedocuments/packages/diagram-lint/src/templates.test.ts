import { describe, expect, it } from 'vitest';
import { buildTemplateTab, TEMPLATES } from '@livedocuments/templates';
import { applyEditOperations, parseEditOperations } from '@livedocuments/edit-operations';
import { lint } from '@liveworkspace/diagram-lint/testing/document-build';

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

  // The advice for two texts over each other, followed on templates whose words have grown (a longer label, or more
  // lines, both running past their boxes), parts the two it names.
  it('parts two texts printed over each other when the advice is followed', () => {
    const grown = [
      (label: string) => Array(5).fill(label).join(' '),
      (label: string) => `${label}\none\ntwo\nthree\nfour`,
    ];
    let advised = 0;
    const still: string[] = [];
    for (const { kind } of TEMPLATES) {
      const made = buildTemplateTab('t', 'T', kind);
      for (const grow of grown) {
        const tab = {
          ...made,
          elements: made.elements.map((el) =>
            el.type === 'text' && el.label ? { ...el, label: grow(el.label) } : el,
          ),
        };
        const over = lint(tab).findings.find((f) => f.message.includes('prints over'));
        if (!over) continue;
        advised++;
        const parsed = parseEditOperations(over.fix);
        const moved = 'errors' in parsed ? parsed : applyEditOperations(tab, parsed.operations);
        if (
          'errors' in moved ||
          lint(moved.tab).findings.some(
            (f) => f.message.includes('prints over') && over.refs.every((r) => f.refs.includes(r)),
          )
        )
          still.push(`${kind}: ${over.fix}`);
      }
    }
    expect(still).toEqual([]);
    expect(advised).toBeGreaterThan(0);
  });
});
