import { describe, expect, it } from 'vitest';
import type { TextRun } from '@liveworkspace/model-core/rich-text';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { aiBlocksToRuns, atLineStart, labelLinePrefix, runsToAiBlocks } from './label-ai-text';

// docs/specs/007-editor/ai-text-actions.md "Formatting survives"; blueprint "Label".
describe('labelLinePrefix', () => {
  it('reads a bullet and a number, and nothing else', () => {
    expect(labelLinePrefix('• one')).toEqual({ list: 'bullet', length: 2 });
    expect(labelLinePrefix('12. twelve')).toEqual({ list: 'numbered', length: 4 });
    expect(labelLinePrefix('2024 was good')).toBeNull();
    expect(labelLinePrefix('3.5 times')).toBeNull();
    expect(labelLinePrefix('')).toBeNull();
  });

  it('reads a long line of digits in bounded time', () => {
    const line = '9'.repeat(200_000);
    expect(cpuMsOf(() => labelLinePrefix(line))).toBeLessThan(cpuBudgetMs(20));
  });
});

describe('runsToAiBlocks and aiBlocksToRuns', () => {
  it('reads marks, links and kept attributes, a block a line', () => {
    const runs: TextRun[] = [
      { text: 'Our ', color: '#ff0000' },
      { text: 'big', bold: true, color: '#ff0000' },
      { text: ' plan\n• see ', color: '#ff0000' },
      { text: 'docs', link: 'https://a.example', color: '#ff0000' },
    ];
    const blocks = runsToAiBlocks(runs);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]!.spans.map((s) => [s.text, s.marks ?? []])).toEqual([
      ['Our ', []],
      ['big', ['bold']],
      [' plan', []],
    ]);
    expect(blocks[1]!.list).toBe('bullet');
    expect(blocks[1]!.spans.map((s) => s.text)).toEqual(['see ', 'docs']);
    expect(blocks[1]!.spans[1]!.link).toBe('https://a.example');
    expect(blocks[0]!.spans[0]!.keep).toEqual({ color: '#ff0000' });
  });

  it('keeps a heading on its line and writes markers back, renumbered', () => {
    const runs = aiBlocksToRuns([
      { spans: [{ text: 'Title' }], keep: { heading: 1 } },
      { spans: [{ text: 'one' }], list: 'numbered' },
      { spans: [{ text: 'two', marks: ['italic'] }], list: 'numbered' },
    ]);
    expect(runs.map((r) => r.text).join('')).toBe('Title\n1. one\n2. two');
    expect(runs[0]!.heading).toBe(1);
    expect(runs.find((r) => r.text === 'two')?.italic).toBe(true);
  });

  it('gives the first block no marker mid-line', () => {
    const runs = aiBlocksToRuns([{ spans: [{ text: 'end' }], list: 'bullet' }], true);
    expect(runs.map((r) => r.text).join('')).toBe('end');
  });

  it('round-trips a label', () => {
    const runs: TextRun[] = [
      { text: 'Hello ', size: 'lg' },
      { text: 'world', underline: true, size: 'lg' },
    ];
    expect(aiBlocksToRuns(runsToAiBlocks(runs))).toEqual(runs);
  });
});

describe('atLineStart', () => {
  it('is true at the start of the text and after a newline', () => {
    const runs: TextRun[] = [{ text: 'ab\ncd' }];
    expect(atLineStart(runs, 0)).toBe(true);
    expect(atLineStart(runs, 3)).toBe(true);
    expect(atLineStart(runs, 1)).toBe(false);
  });
});
