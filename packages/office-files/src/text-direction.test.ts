import { describe, expect, it } from 'vitest';
import { readsRightToLeft, runReadsRightToLeft } from './text-direction';

describe('text direction', () => {
  it('reads a paragraph in the direction of its first letter', () => {
    expect(readsRightToLeft('שלום world')).toBe(true);
    expect(readsRightToLeft('1. "مرحبا"')).toBe(true);
    expect(readsRightToLeft('Hello שלום')).toBe(false);
    expect(readsRightToLeft('123 !')).toBe(false);
    expect(readsRightToLeft('')).toBe(false);
  });

  it('writes a run right to left unless it is left-to-right words alone', () => {
    expect(runReadsRightToLeft('שלום')).toBe(true);
    expect(runReadsRightToLeft(' ! ')).toBe(true);
    expect(runReadsRightToLeft('Word')).toBe(false);
  });
});
