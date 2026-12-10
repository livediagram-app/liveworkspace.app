import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allArticles } from '@liveworkspace/help-registry/catalogue';
import { APP_DIR, articleFile } from '../testing/scoped-articles';
import { findEchoes, likeness, normalise, noteRuns } from './note-echoes';

// Every article writes what its apps share once (liveworkspace/docs/specs/017-help/help-centre.md "Write it once"):
// no two notes side by side that say the same thing with the app's words swapped, and no note naming every app the
// article applies to.

describe('the echo finder', () => {
  it('reads notes side by side as one run, and text between as two', () => {
    const src = [
      '<AppNote app="livediagram">\n\nA\n\n</AppNote>',
      '',
      '<AppNote app="liveplanner">\n\nB\n\n</AppNote>',
      'Shared text.',
      '<AppNote app="livedesign">\n\nC\n\n</AppNote>',
    ].join('\n');
    expect(noteRuns(src).map((r) => r.map((n) => n.apps[0]))).toEqual([
      ['livediagram', 'liveplanner'],
      ['livedesign'],
    ]);
  });

  it('finds one sentence written per app', () => {
    const a = normalise(
      '`livediagram` is a command line for the livediagram API, finding canvases.',
    );
    const b = normalise('`liveplanner` is a command line for the liveplanner API, finding plans.');
    expect(likeness(a, b)).toBe(1);
    const src = `<AppNote app="livediagram">\n\n\`livediagram\` is a command line for the livediagram API.\n\n</AppNote>\n\n<AppNote app="liveplanner">\n\n\`liveplanner\` is a command line for the liveplanner API.\n\n</AppNote>`;
    expect(findEchoes(src, ['livediagram', 'liveplanner']).map((e) => e.rule)).toEqual(['echo']);
  });

  it('leaves notes that really differ', () => {
    const src = `<AppNote app="livediagram">\n\nDraw shapes, connect them with arrows and lay them out with Auto Layout.\n\n</AppNote>\n\n<AppNote app="liveplanner">\n\nMove cards between columns; a Sheet holds rows and formulas instead.\n\n</AppNote>`;
    expect(findEchoes(src, ['livediagram', 'liveplanner'])).toEqual([]);
  });

  it('finds a note that names every app', () => {
    const src = `<AppNote app="livediagram,liveplanner">\n\nThe same for both.\n\n</AppNote>`;
    expect(findEchoes(src, ['livediagram', 'liveplanner']).map((e) => e.rule)).toEqual([
      'every-app',
    ]);
  });
});

describe('every article writes what its apps share once', () => {
  const found: string[] = [];
  for (const article of allArticles) {
    const file = `${APP_DIR}/${articleFile(article)}`;
    if (!existsSync(file)) continue;
    for (const echo of findEchoes(readFileSync(file, 'utf8'), article.apps))
      found.push(`${articleFile(article)}:${echo.line} ${echo.message}`);
  }
  it('has no echoed or every-app notes', () => {
    // ECHO_REPORT=<file> writes the findings out, one a line, to work through.
    if (process.env.ECHO_REPORT) writeFileSync(process.env.ECHO_REPORT, `${found.join('\n')}\n`);
    expect(found).toEqual([]);
  });
});
