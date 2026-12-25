import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  AI_CUT_AT_QUOTE,
  QUOTE_SHOWN_MAX,
  aiMisquoted,
  cutAtQuote,
  quoteMiss,
  quotedPhrases,
} from './ai-quotes';
import { F4_CUT, F4_MISQUOTED, F4_RESPOND } from './test-fixtures';

// docs/specs/026-plan/automations.md "Quoted words are checked" (Work Tracker 2008).

describe('card F-4', () => {
  it('catches the reply that changed Drop as Shape to Draw as Shape', () => {
    expect(quoteMiss(F4_MISQUOTED, F4_RESPOND)).toBe('Draw as Shape');
  });

  it('passes the reply that keeps the name', () => {
    expect(quoteMiss("By turning on 'Drop as Shape' in the Icons panel", F4_RESPOND)).toBeNull();
    expect(quoteMiss('Turn on “Drop as Shape” in the Icons panel.', F4_RESPOND)).toBeNull();
  });

  it('says the miss in the Audit Trail', () => {
    expect(aiMisquoted('Draw as Shape')).toBe(
      'The AI quoted "Draw as Shape", which the card doesn\'t say word for word',
    );
    const long = aiMisquoted('word '.repeat(40));
    expect(long).toContain('…"');
    expect(long.length).toBeLessThan(QUOTE_SHOWN_MAX + 60);
  });
});

describe('an answer cut at a quotation mark', () => {
  it('is told by the space it ends on', () => {
    expect(cutAtQuote(F4_CUT)).toBe(true);
    expect(cutAtQuote('Thanks, the toggle is labelled\n')).toBe(true);
    expect(cutAtQuote("Turn on 'Drop as Shape' in the Icons panel.")).toBe(false);
    expect(cutAtQuote('Turn it on in the Icons panel.\n')).toBe(false);
    expect(cutAtQuote("Turn on 'Drop as Shape' ")).toBe(false);
    expect(cutAtQuote('   ')).toBe(false);
    expect(cutAtQuote('')).toBe(false);
    expect(AI_CUT_AT_QUOTE).toBe("The AI's answer stopped short where a quotation mark opened");
  });
});

describe('quotation marks', () => {
  it.each([
    ["Turn on 'Drop as Shape' now", 'straight single'],
    ['Turn on "Drop as Shape" now', 'straight double'],
    ['Turn on ‘Drop as Shape’ now', 'curly single'],
    ['Turn on “Drop as Shape” now', 'curly double'],
    ['Turn on „Drop as Shape“ now', 'low double'],
    ['Turn on ‚Drop as Shape‘ now', 'low single'],
    ['Activez « Drop as Shape » maintenant', 'guillemets with spaces'],
    ['Aktivieren Sie »Drop as Shape« jetzt', 'reversed guillemets'],
    ['Turn on ”Drop as Shape” now', 'a closing curl used to open'],
  ])('reads %s (%s) alike', (text) => {
    expect(quotedPhrases(text)).toEqual(['Drop as Shape']);
    expect(quoteMiss(text, F4_RESPOND)).toBeNull();
    expect(quoteMiss(text.replace('Drop', 'Draw'), F4_RESPOND)).toBe('Draw as Shape');
  });

  it('matches across mark styles: the card in double, the answer in single, and back', () => {
    expect(quoteMiss('Open "Export settings".', "Open 'Export settings' from the menu")).toBeNull();
    expect(quoteMiss("Open 'Export settings'.", 'Open ‘Export settings’ from the menu')).toBeNull();
  });

  it.each([
    "We don't know yet, but it's on our list.",
    'Nous avons mis l’export en haut du menu.',
    "We read the reporter's note and the reporters' notes.",
    'The reporter’s screen is 5" wide and the 12" one too.',
    "It's fixed, and it isn't 'Draw' anything.",
  ])('never takes an apostrophe for a quote: %s', (text) => {
    expect(quoteMiss(text, 'Thanks')).toBe(text.includes("'Draw'") ? 'Draw' : null);
  });

  it('keeps apostrophes inside a quote', () => {
    expect(quotedPhrases("Press 'Don't Save' to leave")).toEqual(["Don't Save"]);
    expect(quoteMiss("Press 'Don't Save' to leave", 'Press “Don’t Save”.')).toBeNull();
  });

  it('reads single and double quotes apart, so a quote inside a quote is its own', () => {
    expect(quotedPhrases('He said "turn on \'Drop as Shape\' first" to us')).toEqual([
      'Drop as Shape',
      "turn on 'Drop as Shape' first",
    ]);
  });

  it('checks no quote left open at a line break or the end', () => {
    expect(quotedPhrases('Turn on "Drop as\nShape" now')).toEqual([]);
    expect(quotedPhrases('Turn on "Draw as Shape')).toEqual([]);
    expect(quotedPhrases("Turn on 'Draw as Shape")).toEqual([]);
    expect(quotedPhrases('""')).toEqual([]);
  });

  it('skips a quote of no letters or digits', () => {
    expect(quoteMiss('Press "…" or "?!"', 'Thanks')).toBeNull();
  });
});

describe('scripts written without spaces', () => {
  it.each([
    ["现在请点击'导出图形'按钮。", '请点击导出图形按钮保存。', "现在请点击'输出图形'按钮。"],
    [
      '‘書き出し’をオンにしてください。',
      '設定で書き出しをオンにする',
      '‘書出し’をオンにしてください。',
    ],
    ["'내보내기'를 켜 주세요.", '설정에서 내보내기를 켭니다', "'보내내기'를 켜 주세요."],
    ["กดปุ่ม'ส่งออก'ได้เลย", 'กดปุ่มส่งออกในเมนู', "กดปุ่ม'นำออก'ได้เลย"],
  ])('reads %s', (right, card, wrong) => {
    expect(quotedPhrases(right)).toHaveLength(1);
    expect(quoteMiss(right, card)).toBeNull();
    expect(quoteMiss(wrong, card)).toBe(quotedPhrases(wrong)[0]);
  });

  it('keeps two quotes in one sentence apart', () => {
    expect(quotedPhrases("打开'设置'，选择'导出'按钮")).toEqual(['设置', '导出']);
  });
});

it('takes a word cut at its start for no quote', () => {
  expect(quotedPhrases("Kies 's avonds 'Opslaan' in het menu.")).toEqual(['Opslaan']);
  expect(quotedPhrases("The '90s theme is under 'Themes' now.")).toEqual(['Themes']);
});

describe('word for word', () => {
  const card = 'Thanks! Open Settings, then turn on Drop as Shape in the Icons panel.';

  it('sets case, spaces and end punctuation aside', () => {
    expect(quoteMiss("Turn on 'drop as shape'.", card)).toBeNull();
    expect(quoteMiss('Turn on "Drop   as Shape."', card)).toBeNull();
    expect(quoteMiss('Open "Settings," then', card)).toBeNull();
    expect(quoteMiss("Turn on 'Drop-as-Shape'", card)).toBeNull();
  });

  it('reads an accent typed apart from its letter as the same letter', () => {
    expect(quoteMiss("Cliquez sur 'Créer'", 'Le bouton Cre\u0301er est en haut')).toBeNull();
  });

  it('starts and ends on a word’s edge', () => {
    expect(quoteMiss("Turn on 'Drop as Shap'", card)).toBe('Drop as Shap');
    expect(quoteMiss("Turn on 'rop as Shape'", card)).toBe('rop as Shape');
    expect(quoteMiss("Turn on 'Shape in the'", card)).toBeNull();
  });

  it('wants the same words in the same order', () => {
    expect(quoteMiss("Turn on 'Shape as Drop'", card)).toBe('Shape as Drop');
    expect(quoteMiss("Turn on 'Drop Shape'", card)).toBe('Drop Shape');
  });

  it('answers the first quote missing, after the ones that are there', () => {
    expect(quoteMiss("Open 'Settings', then 'Icon Panel' and 'Nope'", card)).toBe('Icon Panel');
  });

  it('reads letters past the basic plane at a word’s edge', () => {
    expect(quoteMiss("Press '𝐀 Bold'", 'Press 𝐀 Bold now')).toBeNull();
    expect(quoteMiss("Press 'Bold'", 'Press 𝐀Bold now')).toBe('Bold');
  });
});

describe('a hostile answer', () => {
  it('costs linear time', () => {
    const card = `${'a '.repeat(20_000)}b`;
    const marks = `'${"a'".repeat(20_000)}`;
    const nested = `"'`.repeat(10_000);
    const long = `'${'a '.repeat(1_999)}c'`;
    expect(cpuMsOf(() => quoteMiss(marks, card))).toBeLessThan(cpuBudgetMs(50));
    expect(cpuMsOf(() => quoteMiss(nested, card))).toBeLessThan(cpuBudgetMs(50));
    expect(cpuMsOf(() => quoteMiss(long, card))).toBeLessThan(cpuBudgetMs(50));
    expect(cpuMsOf(() => quoteMiss(`'a' `.repeat(1_000), card))).toBeLessThan(cpuBudgetMs(50));
    const misses = Array.from({ length: 400 }, (_, i) => `'${'a '.repeat(i % 40)}x'`).join(' ');
    expect(cpuMsOf(() => quoteMiss(misses, `${'a '.repeat(20_000)}`))).toBeLessThan(
      cpuBudgetMs(50),
    );
  });
});
