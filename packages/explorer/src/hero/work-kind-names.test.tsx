// A tile's name never breaks mid-word (liveworkspace/docs/specs/004-index/one-explorer.md "What you can make, on Home's
// hero", Work Tracker 2201): every piece of every name the hero can show fits the narrowest tile, a piece being what
// stands between two places it may break (a space, a hyphen, a `<wbr>`). jsdom lays nothing out, so a name's width
// is the sum of its letters' advances.
import { render } from '@testing-library/react';
import type { App } from '@liveworkspace/index-client';
import { APP_NAMES } from '@liveworkspace/sites';
import { describe, expect, it } from 'vitest';
import { WorkKinds } from './WorkKinds';
import { WORK_KINDS } from './work-kinds';

// Inter's semibold advances, in em: as wide as any system face the Explorer is drawn in on an iPad, a Mac, Windows or
// Android, so a name that fits in it fits in them.
const ADVANCE: Record<string, number> = Object.fromEntries(
  (
    'A73 B66 C74 D72 E61 F59 G75 H75 I28 J58 K70 L57 M92 N76 O77 P65 Q77 R65 S65 T66 U74 V73 W102 X72 Y71 Z65 ' +
    'a57 b62 c58 d62 e59 f39 g63 h61 i26 j26 k57 l26 m90 n61 o61 p62 q62 r40 s55 t35 u61 v59 w84 x57 y59 z57 -47'
  )
    .split(' ')
    .map((pair) => [pair[0]!, Number(pair.slice(1)) / 100]),
);
const em = (text: string) =>
  [...text].reduce((sum, letter) => {
    const advance = ADVANCE[letter];
    if (advance === undefined) throw new Error(`no advance for "${letter}"`);
    return sum + advance;
  }, 0);

// The narrowest tile's line, in em of its name: 61 px at 11 px, four across a 21.25rem hero (WorkKinds.tsx GRID), and
// 72.5 px at 13 px, four across a 29rem one. The wider is the tighter.
const NARROWEST_EM = Math.min(61 / 11, 72.5 / 13) - 0.05;

const SETS: (readonly App[] | null)[] = [
  null,
  ...APP_NAMES.map((app) => [app]),
  ...APP_NAMES.flatMap((a, i) => APP_NAMES.slice(i + 1).map((b) => [a, b])),
  ['livediagram', 'liveplanner', 'livedesign'],
  APP_NAMES.slice(0, 5),
];

/** Every name the hero can show, as its pieces: "White", "board". */
const names = new Map<string, { pieces: string[]; aria: string }>();
for (const apps of SETS) {
  const { container, unmount } = render(<WorkKinds app="liveplanner" apps={apps} />);
  for (const tile of container.querySelectorAll('[data-work-kind]')) {
    const name = tile.querySelector('span')!;
    names.set(name.textContent!, {
      pieces: name.innerHTML.split(/<wbr>| |(?<=-)/),
      aria: tile.getAttribute('aria-label')!,
    });
  }
  unmount();
}

describe('the tiles’ names', () => {
  it('are all here: every app’s kinds, and every app’s one word', () => {
    for (const app of APP_NAMES.filter((a) => a !== 'liveknowledge'))
      for (const kind of WORK_KINDS[app]) expect([...names.keys()]).toContain(kind.label);
    expect([...names.keys()]).toEqual(
      expect.arrayContaining(['Canvas', 'Plan', 'Document', 'Design', 'Space', 'Knowledgebase']),
    );
  });

  it('fit the narrowest tile piece by piece, so none breaks mid-word', () => {
    const tooWide = [...names].flatMap(([name, { pieces }]) =>
      pieces.filter((p) => em(p) > NARROWEST_EM).map((p) => `${name}: ${p}`),
    );
    // A new kind here needs its break in WorkKinds.tsx WORD_BREAKS.
    expect(tooWide).toEqual([]);
  });

  it('break where their words meet when one word is too long for it', () => {
    const long = [...names].filter(([name]) => !/[ -]/.test(name) && em(name) > NARROWEST_EM);
    expect(Object.fromEntries(long.map(([name, { pieces }]) => [name, pieces]))).toEqual({
      Whiteboard: ['White', 'board'],
      Infographic: ['Info', 'graphic'],
      Knowledgebase: ['Knowledge', 'base'],
    });
  });

  it('stay one whole word to a screen reader', () => {
    for (const [name, { aria }] of names) expect(aria).toMatch(new RegExp(`^New ${name}( in |$)`));
  });
});

describe('the tiles’ room', () => {
  const classesOf = (apps: readonly App[] | null) => {
    const { container, unmount } = render(<WorkKinds app="liveplanner" apps={apps} />);
    const out = {
      grid: container.querySelector('ul')!.className,
      tile: container.querySelector('[data-work-kind]')!.className,
      name: container.querySelector('[data-work-kind] span')!.className,
    };
    unmount();
    return out;
  };

  it('goes by the hero’s width, two across where four would not fit a name', () => {
    const { grid } = classesOf(['livediagram']);
    expect(grid).toContain('max-sm:@max-[21.25rem]:grid-cols-2');
    expect(grid).toContain('sm:@max-[24rem]:grid-cols-2');
  });

  it.each([[null], [['livediagram'] as const]])(
    'never sizes a tile by the window, and keeps a row one height: %s',
    (apps) => {
      const { grid, tile, name } = classesOf(apps);
      const bare = /(^|\s)sm:(?!@)/;
      for (const classes of [grid, tile, name]) expect(classes).not.toMatch(bare);
      expect(tile).toContain('h-full');
      expect(name).toContain('text-[11px]');
    },
  );
});
