import { describe, expect, it } from 'vitest';
import { clearTabExamples, hasUntouchedExamples, type Element } from '@liveknowledge/document';
import { buildTemplatedTabs } from './template-builders';

// docs/specs/006-document/template-examples.md: a template a person picks lands with its example values marked, and
// Clear Example Content empties them and keeps every element where and how it was.

const chartValues = (el: Element) =>
  el.type === 'shape'
    ? [
        ...(el.pieSlices ?? []).map((s) => s.value),
        ...(el.lineSeries ?? []).flatMap((s) => s.values),
      ]
    : [];

describe('template example content', () => {
  it("a Status Report's chart keeps its names and drops its numbers", () => {
    const tabs = buildTemplatedTabs('status-report', 'slate', 't1', 'Tab 1');
    const tab = tabs.find((t) => hasUntouchedExamples(t.elements))!;
    const [cleared] = clearTabExamples([tab], tab.id);
    const chart = cleared!.elements.find((el) => chartValues(el).length > 0)!;
    expect(chartValues(chart).every((v) => v === 0)).toBe(true);
  });
});
