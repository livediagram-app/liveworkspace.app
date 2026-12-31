import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { jsonFaultLine } from './json-line';

describe('jsonFaultLine', () => {
  it.each(['{}', '[]', ' [1, -2.5e3, true, null, "a\\"b"]\n', '{"a":{"b":[{}]}}', '"x"'])(
    'is null for JSON: %s',
    (text) => expect(jsonFaultLine(text)).toBeNull(),
  );

  it.each<[string, number]>([
    ['', 1],
    ['{\n"a": 1,\n}', 3],
    ['{\n"a": 1\n"b": 2}', 3],
    ['{\n"a"\n1}', 3],
    ['[1,\n2\n}', 3],
    ['[1,\n01]', 2],
    ['[1,\nnope]', 2],
    ['{\nx: 1}', 2],
    ['{}\n\n{}', 3],
    ['{\n"a": "b\nc"}', 2],
    ['{"a":\n"open', 2],
    ['{"a": [1,\n\n', 3],
    ['<<<<<<< HEAD\n{}', 1],
    ['{\n<<<<<<< HEAD\n"a": 1}', 2],
  ])('names the line of the first fault: %j', (text, line) => {
    expect(jsonFaultLine(text)).toBe(line);
  });

  it('costs a long hostile text its length', () => {
    for (const text of [
      '['.repeat(2_000_000),
      `[${'1'.repeat(2_000_000)}x`,
      `["${'\\"'.repeat(1_000_000)}`,
      `[${'a'.repeat(2_000_000)}`,
    ])
      expect(cpuMsOf(() => jsonFaultLine(text))).toBeLessThan(cpuBudgetMs(1500));
  });
});
