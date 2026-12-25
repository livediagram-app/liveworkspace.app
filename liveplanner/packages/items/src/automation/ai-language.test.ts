import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  LANGUAGE_READ_MAX,
  aiWrongLanguage,
  languageMiss,
  languageName,
  textLanguage,
} from './ai-language';
import { F6_DESCRIPTION, F6_FRENCH, F6_RESPOND, F6_TITLE } from './test-fixtures';

// docs/specs/026-plan/automations.md "The language is checked" (Work Tracker 2007).

describe('textLanguage', () => {
  it.each([
    [
      'en',
      'The export button is hard to find on mobile, and we have moved it to the top of the menu.',
    ],
    [
      'fr',
      'Le bouton d’exportation est difficile à trouver sur mobile, nous l’avons mis en haut du menu.',
    ],
    [
      'es',
      'El botón de exportar es difícil de encontrar en el móvil y lo hemos puesto arriba del menú.',
    ],
    [
      'de',
      'Die Schaltfläche zum Exportieren ist auf dem Handy schwer zu finden und wir haben sie nach oben verschoben.',
    ],
    [
      'it',
      'Il pulsante per esportare è difficile da trovare sul telefono e lo abbiamo messo in alto nel menu.',
    ],
    [
      'pt',
      'O botão de exportar é difícil de encontrar no telemóvel e nós colocamos ele no topo do menu para você.',
    ],
    [
      'nl',
      'De knop om te exporteren is op de telefoon moeilijk te vinden en we hebben hem naar boven verplaatst.',
    ],
    ['cyrillic', 'Кнопку экспорта трудно найти на телефоне.'],
    ['greek', 'Το κουμπί εξαγωγής είναι δύσκολο να βρεθεί.'],
    ['arabic', 'من الصعب العثور على زر التصدير.'],
    ['hebrew', 'קשה למצוא את כפתור הייצוא.'],
    ['devanagari', 'निर्यात बटन ढूंढना कठिन है।'],
    ['thai', 'หาปุ่มส่งออกได้ยาก'],
    ['hangul', '내보내기 버튼을 찾기 어렵습니다.'],
    ['cjk', 'エクスポートボタンが見つけにくいです。'],
    ['cjk', '导出按钮很难找到。'],
  ])('tells %s', (language, text) => {
    expect(textLanguage(text)).toBe(language);
  });

  it.each([
    ['empty', ''],
    ['too few letters', 'Ok'],
    ['a short title', 'Export button'],
    ['a short French title', 'Bouton export cassé'],
    ['numbers and marks', '42 · 17% → 3.5'],
    ['code', 'const x = fetch(url).then(r => r.json())'],
    ['a mix of two languages', 'Le bouton ne marche pas on the mobile app and it is broken'],
    // Languages with no list of their own: their few words shared with another's never make them that one.
    [
      'Swedish',
      'Exporten misslyckas när det finns många kort på tavlan. För att spara den måste man trycka på knappen, och det är inte lätt att hitta den. Vi behöver att den fungerar för alla i en grupp.',
    ],
    [
      'Hungarian',
      'Az exportálás nem sikerül, ha sok kártya van a táblán. Van itt egy hiba, van egy javítás is, de nem van kész.',
    ],
    [
      'Chinese quoting an English error',
      '导出功能在卡片很多时失败，页面显示：The request was refused by the server, and it can not be retried. 请修复导出按钮。',
    ],
    ['a list of names', 'Ana Costa, Ben Okafor, Chen Wei'],
  ])('is unsure of %s', (_, text) => {
    expect(textLanguage(text)).toBeNull();
  });

  it('classes the edges of the Latin and Greek ranges', () => {
    // × and ÷ sit inside Latin-1's letters but are marks; Vietnamese's letters are Latin with no common words.
    expect(textLanguage('× ÷ × ÷ Ỳ Ỷ Ỹ Ạ')).toBeNull();
    expect(textLanguage('ἀγαθὸς ἀνήρ ἐστιν')).toBe('greek');
  });

  it('splits words at apostrophes and reads accents', () => {
    expect(textLanguage("l'export d'un fichier est très lent et ça bloque")).toBe('fr');
  });

  it('reads an accent typed apart from its letter', () => {
    const text = 'Ça a été très lent, déjà cassé où on était';
    expect(textLanguage(text.normalize('NFD'))).toBe(textLanguage(text));
    expect(textLanguage(text)).toBe('fr');
  });

  it('reads only the start of a very long text', () => {
    const english = 'The button is on the top of the menu. ';
    const french = 'Le bouton est dans le menu et la page. ';
    const text =
      english.repeat(Math.ceil(LANGUAGE_READ_MAX / english.length)) + french.repeat(1000);
    expect(textLanguage(text)).toBe('en');
  });

  it('costs linear time on a long hostile answer', () => {
    const word = 'a'.repeat(LANGUAGE_READ_MAX * 4);
    const marks = "'’-".repeat(LANGUAGE_READ_MAX);
    const mixed = 'Кa中 '.repeat(LANGUAGE_READ_MAX);
    expect(cpuMsOf(() => textLanguage(word))).toBeLessThan(cpuBudgetMs(50));
    expect(cpuMsOf(() => textLanguage(marks))).toBeLessThan(cpuBudgetMs(50));
    expect(cpuMsOf(() => textLanguage(mixed))).toBeLessThan(cpuBudgetMs(50));
  });
});

// What the real model wrote in the check of Work Tracker 2007 (Workers AI, 2026-12-24).
describe('the real model’s answers', () => {
  it.each([
    [
      'fr',
      "Cette carte de type Feedback concerne la difficulté de trouver le bouton d'exportation sur mobile. Elle se trouve " +
        "dans la colonne Respond. L'utilisateur signale qu'il ne voyait pas où exporter le plan sur son téléphone.",
    ],
    [
      'es',
      'Esta tarjeta de feedback trata sobre la dificultad de un usuario para cambiar el idioma de la aplicación en el ' +
        'móvil. Actualmente se encuentra en la columna Respond.',
    ],
    [
      'en',
      'Thanks for telling us. The export option now sits at the top of the More menu on mobile, so it is only one tap ' +
        'away for you.',
    ],
    [
      'de',
      'Danke für den Hinweis. Wir haben den Fehler behoben, und die E-Mails kommen jetzt nur noch einmal.',
    ],
    [
      'it',
      'Grazie della segnalazione. Abbiamo risolto il problema e le scadenze sono di nuovo visibili nella vista calendario.',
    ],
  ])('tells %s', (language, text) => {
    expect(textLanguage(text)).toBe(language);
  });
});

describe('languageMiss', () => {
  it('passes a Danish answer to a Danish card, a language with no list', () => {
    const card =
      'Eksporten fejler når der er mange kort på tavlen. For at gemme den skal man trykke på knappen, og det er ikke nemt at finde.';
    const answer = 'Den er rettet nu, og den der fejl kommer ikke igen i den nye udgave.';
    expect(languageMiss(answer, card)).toBeNull();
  });

  const english = [F6_TITLE, F6_DESCRIPTION, F6_RESPOND].join('\n');

  it('catches card F-6 summarised in French', () => {
    expect(textLanguage(english)).toBe('en');
    expect(languageMiss(F6_FRENCH, english)).toEqual({ got: 'fr', expected: 'en' });
    expect(aiWrongLanguage({ got: 'fr', expected: 'en' })).toBe(
      "The AI wrote in French, not in the card's language (English)",
    );
  });

  it('passes an answer in the card’s language or in English', () => {
    const french =
      'Le bouton d’exportation est difficile à trouver sur mobile, il est dans le menu.';
    expect(
      languageMiss('Le bouton a été mis en haut du menu pour vous et pour les autres.', french),
    ).toBeNull();
    expect(
      languageMiss('The export button is now at the top of the menu for you.', french),
    ).toBeNull();
    expect(languageMiss('The export button is now at the top of the menu.', english)).toBeNull();
  });

  it('fails an answer in a third language', () => {
    const french =
      'Le bouton d’exportation est difficile à trouver sur mobile, il est dans le menu.';
    expect(
      languageMiss('El botón de exportar está en el menú para los que lo buscan.', french),
    ).toEqual({
      got: 'es',
      expected: 'fr',
    });
    expect(languageMiss('Кнопка экспорта теперь вверху меню.', english)).toEqual({
      got: 'cyrillic',
      expected: 'en',
    });
  });

  it('never fails a short, mixed or odd card, nor an unsure answer', () => {
    expect(languageMiss(F6_FRENCH, 'Bouton export')).toBeNull();
    expect(
      languageMiss(F6_FRENCH, 'Le bouton ne marche pas on the mobile app and it is broken'),
    ).toBeNull();
    expect(languageMiss('Export moved: Settings › Export.', english)).toBeNull();
  });

  it('names every language it tells', () => {
    expect(languageName('cjk')).toBe('Chinese or Japanese');
    expect(languageName('hangul')).toBe('Korean');
  });
});
