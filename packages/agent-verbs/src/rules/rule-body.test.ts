import { describe, expect, it } from 'vitest';
import { ruleBodyOf } from './rule-body';

const body = { name: 'T', trigger: { kind: 'comment_added' }, steps: [] };

describe('ruleBodyOf', () => {
  it('reads a plain rule object', () => {
    expect(ruleBodyOf(JSON.stringify(body))).toEqual(body);
  });

  it('reads what rule get printed: its line, then the body', () => {
    const printed = `a76f  off  never run  0 this week  "T": When Comment Added\n${JSON.stringify(body, null, 2)}\n`;
    expect(ruleBodyOf(printed)).toEqual(body);
  });

  it('reads rule get --json, taking its rule', () => {
    expect(ruleBodyOf(JSON.stringify({ line: { id: 'a76f', name: 'T' }, rule: body }))).toEqual(
      body,
    );
  });

  it('answers null for anything that is no object', () => {
    for (const text of ['', 'nope', '[1]', '"x"', 'line\nnot json'])
      expect(ruleBodyOf(text)).toBeNull();
  });
});
