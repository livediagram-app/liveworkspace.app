import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// liveworkspace/docs/specs/022-interface-design/close-button.md "Help and the close, one well": every modal, drawer and
// tool panel that closes has a Help, and the two share one pill (HeaderCloseWell). This scans every app's and
// package's source for:
// - a hero header that closes (`onClose=`) with no `help=`;
// - a help link handed to a hero header's `actions` (it belongs in `help`, inside the pill);
// - a close placed by hand (`<DialogCloseButton`) outside the pill, beside or without its Help;
// - a ⋯ menu beside the pill rather than in it (close-button.md "The ⋯ menu, inside the pill"): a file that draws the
//   pill and a ⋯ menu hands the menu to the pill (`menu=`), never to a hero header's `actions`;
// - a Maximise beside the pill rather than in it (close-button.md "Maximise, inside the pill", Work Tracker 2049): a
//   file that draws the pill and a maximise or full-screen glyph hands it to the pill (`maximise=`), never to a hero
//   header's `actions`.
// A file that must keep one is listed below with why.

const ROOT = join(__dirname, '..', '..', '..', '..');
const SCANNED = [
  'packages',
  'liveworkspace/apps',
  ...[
    'livediagram',
    'liveplanner',
    'livedocuments',
    'livedesign',
    'livehuddle',
    'liveknowledge',
    'livesites',
    'livemanage',
  ].map((p) => `${p}/apps`),
];
const SKIP_DIR = new Set([
  'node_modules',
  '.next',
  '.next-dev',
  'out',
  'dist',
  '.wrangler',
  'e2e',
  'illustrations',
]);

// Hero headers that close with no Help, each with why.
const NO_HELP: Readonly<Record<string, string>> = {};

// Files that place the close by hand rather than through the pill, each with why.
const OWN_CLOSE: Readonly<Record<string, string>> = {
  'packages/ui/src/dialog/HeaderCloseWell.tsx': 'the pill itself',
  'packages/explorer/src/explorer/space-dash/ProCard.tsx':
    'takes a card off the Dashboard (close-button.md "On a card in the brand’s colour"), no header with a Help',
};

function sources(dir: string, out: string[] = []): string[] {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (!SKIP_DIR.has(e.name)) sources(join(dir, e.name), out);
    } else if (e.name.endsWith('.tsx') && !e.name.includes('.test.')) out.push(join(dir, e.name));
  }
  return out;
}

// Each `<Tag ...>` opening element's attribute text, walking braces, strings and nested JSX to its end.
function elements(src: string, tag: string): string[] {
  const found: string[] = [];
  const re = new RegExp(`<${tag}\\b`, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length;
    let depth = 0;
    let quote: string | null = null;
    for (; i < src.length; i++) {
      const c = src[i];
      if (quote) {
        if (c === '\\') i++;
        else if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'" || c === '`') quote = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (depth === 0 && c === '>') break;
    }
    found.push(src.slice(m.index, i + 1));
  }
  return found;
}

const files = SCANNED.flatMap((d) => sources(join(ROOT, d))).map((f) => ({
  path: relative(ROOT, f),
  src: readFileSync(f, 'utf8'),
}));

const HELP_LINK = /<(?:HelpArticleLink|HelpLink|HeaderHelpLink|\w*HelpLink)\b/;

// The ⋯ triggers, and every menu component (named `…Menu`, `…MenuButton` or `…More`) exported from a file that draws
// one (an app's `ItemPanelMenu`): a ⋯ menu.
const ELLIPSIS_TRIGGER =
  /<(?:EllipsisTriggerButton|EllipsisMenuButton|EllipsisGlyph|EllipsisIcon|HeaderMenuButton)\b/;
// The pill's and the hero header's own files, and the triggers' own, draw them by definition.
const PILL_SELF = new Set([
  'packages/ui/src/dialog/HeaderCloseWell.tsx',
  'packages/ui/src/dialog/HeaderMenuButton.tsx',
  'packages/ui/src/dialog/HeaderMaximiseButton.tsx',
  'packages/ui/src/dialog/hero/HeroDialogHeader.tsx',
]);

export function ellipsisMenuNames(srcs: readonly string[]): Set<string> {
  const names = new Set(['EllipsisTriggerButton', 'EllipsisMenuButton', 'HeaderMenuButton']);
  for (const src of srcs) {
    if (!ELLIPSIS_TRIGGER.test(src)) continue;
    for (const m of src.matchAll(
      /export\s+(?:function|const)\s+([A-Z]\w*(?:Menu|MenuButton|More))\b/g,
    ))
      names.add(m[1] ?? '');
  }
  return names;
}

// A file that draws the pill (`<HeaderCloseWell`, `<HeroDialogHeader`) and a ⋯ menu beside it: no pill there takes
// a `menu=`, or a hero header's `actions` holds the ⋯ menu.
export function menuBesidePill(src: string, menuNames: ReadonlySet<string>): boolean {
  const pills = [...elements(src, 'HeaderCloseWell'), ...elements(src, 'HeroDialogHeader')];
  if (!pills.length) return false;
  const tags = [...src.matchAll(/<([A-Z]\w*)\b/g)].map((m) => m[1] ?? '');
  const isMenu = (text: string) =>
    [...text.matchAll(/<([A-Z]\w*)\b/g)].some((m) => menuNames.has(m[1] ?? ''));
  const inActions = elements(src, 'HeroDialogHeader').some((el) => {
    const actions = el.match(/\bactions=\{([\s\S]*?)\}\s*(?:\w+=|\/?>)/);
    return actions ? isMenu(actions[1] ?? '') : false;
  });
  if (inActions) return true;
  if (!tags.some((t) => menuNames.has(t))) return false;
  return !pills.some((el) => /\bmenu=\{/.test(el));
}

// A maximise or full-screen control: the maximise and minimise glyphs, by component or by their lucide geometry, and
// the shared pill part.
const MAXIMISE =
  /<(?:MaximizeIcon|MinimizeIcon|MaximiseGlyph|MinimiseGlyph|HeaderMaximiseButton|ItemMaximiseButton)\b|\blucide(?:Maximize|Minimize)2?\b/;

// A file that draws the pill and a Maximise beside it: no pill there takes a `maximise=`, or a hero header's
// `actions` holds it.
export function maximiseBesidePill(src: string): boolean {
  const pills = [...elements(src, 'HeaderCloseWell'), ...elements(src, 'HeroDialogHeader')];
  if (!pills.length || !MAXIMISE.test(src)) return false;
  const inActions = elements(src, 'HeroDialogHeader').some((el) => {
    const actions = el.match(/\bactions=\{([\s\S]*?)\}\s*(?:\w+=|\/?>)/);
    return actions ? MAXIMISE.test(actions[1] ?? '') : false;
  });
  return inActions || !pills.some((el) => /\bmaximise=\{/.test(el));
}

describe('header Help and close guard', () => {
  it('gives every hero header that closes a Help', () => {
    const offenders = files
      .filter(({ path }) => !(path in NO_HELP))
      .filter(({ src }) =>
        elements(src, 'HeroDialogHeader').some(
          (el) => /\bonClose=/.test(el) && !/\bhelp=/.test(el),
        ),
      )
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  it('puts a hero header’s help link in `help`, never `actions`', () => {
    const offenders = files
      .filter(({ src }) =>
        elements(src, 'HeroDialogHeader').some((el) => {
          const actions = el.match(/\bactions=\{([\s\S]*?)\}\s*(?:\w+=|\/?>)/);
          return actions ? HELP_LINK.test(actions[1] ?? '') : false;
        }),
      )
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  it('draws every `help=` in the header look, the same 44 px as the close', () => {
    // A `help={<…HelpLink …/>}`, `help: <…HelpLink …/>` or `renderHelp: (a) => <…HelpLink …/>` (any element, any component) must be HeaderHelpLink or a help link with
    // variant="header": the old `icon` look (28 px, square corners) beside the 44 px X breaks the pill.
    const offenders = files
      .filter(({ src }) =>
        [
          ...src.matchAll(
            /\b(?:help|renderHelp)(?:=\{|:)\s*(?:\([^)]*\)\s*=>\s*)?\(?\s*(<(\w+)\b[^>]*>)/g,
          ),
        ].some(
          ([, el = '', tag = '']) =>
            /HelpLink$/.test(tag) && tag !== 'HeaderHelpLink' && !/variant=["']header["']/.test(el),
        ),
      )
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  it('places every close through the pill', () => {
    const offenders = files
      .filter(({ path }) => !(path in OWN_CLOSE) && !path.endsWith('dialog/DialogCloseButton.tsx'))
      .filter(({ src }) => /<DialogCloseButton\b/.test(src))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  it('puts every ⋯ menu beside the pill inside it, between Help and the close', () => {
    const names = ellipsisMenuNames(files.map((f) => f.src));
    const offenders = files
      .filter(({ path }) => !PILL_SELF.has(path))
      .filter(({ src }) => menuBesidePill(src, names))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  it('puts every Maximise beside the pill inside it, just before the close', () => {
    const offenders = files
      .filter(({ path }) => !PILL_SELF.has(path))
      .filter(({ src }) => maximiseBesidePill(src))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  it('knows a Maximise beside the pill from one inside it', () => {
    // Beside it, loose or in a hero header's actions: caught.
    expect(
      maximiseBesidePill(
        '<div><button><MaximizeIcon /></button><HeaderCloseWell help={h} onClose={close} /></div>',
      ),
    ).toBe(true);
    expect(
      maximiseBesidePill(
        '<HeroDialogHeader art={a} actions={<button><MaximizeIcon /></button>} help={h} maximise={m} onClose={close} />',
      ),
    ).toBe(true);
    // Handed to the pill: fine.
    expect(
      maximiseBesidePill(
        '<HeroDialogHeader art={a} help={h} maximise={<HeaderMaximiseButton label="Full Screen" />} onClose={close} />',
      ),
    ).toBe(false);
    // A Maximise with no pill in the file, or a pill with none: not this rule's.
    expect(maximiseBesidePill('<div><MaximizeIcon /></div>')).toBe(false);
    expect(maximiseBesidePill('<HeaderCloseWell help={h} onClose={close} />')).toBe(false);
  });

  it('knows a ⋯ menu beside the pill from one inside it', () => {
    const names = ellipsisMenuNames([
      "export function CardMenu() { return <EllipsisTriggerButton label='More' />; }",
    ]);
    expect(names.has('CardMenu')).toBe(true);
    // Loose beside the pill: caught.
    expect(
      menuBesidePill(
        '<div><CardMenu /><HeaderCloseWell help={<HelpLink variant="header" />} onClose={close} /></div>',
        names,
      ),
    ).toBe(true);
    // A hand-drawn ⋯ beside the pill: caught.
    expect(
      menuBesidePill(
        '<div><EllipsisTriggerButton label="More" /><HeaderCloseWell help={h} onClose={close} /></div>',
        names,
      ),
    ).toBe(true);
    // In a hero header's actions: caught, even with a `menu=` elsewhere.
    expect(
      menuBesidePill(
        '<HeroDialogHeader art={a} actions={<CardMenu />} help={h} menu={m} onClose={close} />',
        names,
      ),
    ).toBe(true);
    // Inside the pill, through a variable or in place: passes.
    expect(
      menuBesidePill(
        'const menu = <CardMenu inPill />; <HeaderCloseWell help={h} menu={menu} onClose={close} />',
        names,
      ),
    ).toBe(false);
    expect(
      menuBesidePill(
        '<HeroDialogHeader art={a} help={h} menu={<CardMenu inPill />} onClose={close} />',
        names,
      ),
    ).toBe(false);
    // A ⋯ menu with no pill in the file, or a pill with no ⋯ menu: not this rule's.
    expect(menuBesidePill('<div><CardMenu /></div>', names)).toBe(false);
    expect(menuBesidePill('<HeaderCloseWell help={h} onClose={close} />', names)).toBe(false);
  });

  it('lists only files that still need it', () => {
    const stale = [...Object.keys(NO_HELP), ...Object.keys(OWN_CLOSE)].filter(
      (p) => !files.some((f) => f.path === p),
    );
    expect(stale).toEqual([]);
  });
});
