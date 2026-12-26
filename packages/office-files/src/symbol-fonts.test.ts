import { describe, expect, it } from 'vitest';
import { symbolRunText, symbolText } from './symbol-fonts';

const sym = (font: string, char: string) =>
  symbolText({
    name: 'w:sym',
    attrs: { 'w:font': font, 'w:char': char },
    children: [],
  });

// Each end of every stretch: one character too many or too few in a stretch shifts all after it.
describe('symbolText', () => {
  it('reads Symbol as Greek letters and mathematics', () => {
    const at = { F021: '!', F040: '≅', F05A: 'Ζ', F060: '‾', F061: 'α', F070: 'π', F07E: '∼' };
    for (const [code, char] of Object.entries(at)) expect(sym('Symbol', code)).toBe(char);
    const high = { F0A0: '€', F0B0: '°', F0C0: 'ℵ', F0D0: '∠', F0E5: '∑', F0F2: '∫' };
    for (const [code, char] of Object.entries(high)) expect(sym('Symbol', code)).toBe(char);
  });
  it('reads Wingdings as its marks, boxes and arrows', () => {
    const at = {
      F02A: '✉',
      F04A: '☺',
      F04F: '⚐',
      F05E: '♈',
      F069: '♓',
      F06C: '●',
      F06F: '□',
      F076: '❖',
      F07E: '❞',
      F08A: '⑩',
      F095: '❿',
      F0A8: '☐',
      F0AB: '★',
      F0E0: '→',
      F0E8: '➔',
      F0FC: '✓',
      F0FE: '☑',
    };
    for (const [code, char] of Object.entries(at)) expect(sym('Wingdings', code)).toBe(char);
    expect(sym('Wingdings 2', 'F050')).toBe('✓');
  });
  it('reads a bare code in a symbol font, and any other font’s character as itself', () => {
    expect(sym('symbol', 'B7')).toBe('•');
    expect(sym('Segoe UI Symbol', '2713')).toBe('✓');
  });
  it('answers null for a drawing no character stands for, and for no code at all', () => {
    expect(sym('Wingdings 3', 'F050')).toBeNull();
    expect(sym('Symbol', 'F0E8')).toBeNull();
    expect(sym('Arial', 'zz')).toBeNull();
    expect(sym('Arial', 'D800')).toBeNull();
  });
});

describe('symbolRunText', () => {
  it('reads every code of a run set in a symbol font', () => {
    expect(symbolRunText('ü J', 'Wingdings')).toEqual({ text: '✓ ☺', left: 0 });
    expect(symbolRunText('\uf0fc\uf0c0', 'Wingdings')).toEqual({ text: '✓', left: 1 });
  });
  it('reads a face kept beside words only where the run is the symbol alone', () => {
    expect(symbolRunText(' à ', '+mn-lt', 'Wingdings').text).toBe(' → ');
    expect(symbolRunText('J', undefined, 'Wingdings').text).toBe('☺');
    expect(symbolRunText('à la carte', undefined, 'Wingdings').text).toBe('à la carte');
    expect(symbolRunText('Next \uf0e0', undefined, 'Wingdings').text).toBe('Next →');
  });
  it('leaves any other font’s words as they are, and leaves out a code no known font has', () => {
    expect(symbolRunText('déjà vu', 'Arial', 'Arial')).toEqual({ text: 'déjà vu', left: 0 });
    expect(symbolRunText('a\uf050b', 'Webdings')).toEqual({ text: 'ab', left: 1 });
    expect(symbolRunText('5\u00a0', 'Symbol').text).toBe('5\u00a0');
  });
});
