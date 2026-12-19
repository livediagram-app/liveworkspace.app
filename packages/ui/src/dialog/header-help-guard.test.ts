import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// liveworkspace/docs/specs/022-interface-design/close-button.md "Help and the close, one well": every modal, drawer and
// tool panel that closes has a Help, and the two share one pill (HeaderCloseWell). This scans every app's and
// package's source for:
// - a hero header that closes (`onClose=`) with no `help=`;
// - a help link handed to a hero header's `actions` (it belongs in `help`, inside the pill);
// - a close placed by hand (`<DialogCloseButton`) outside the pill, beside or without its Help.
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
    'livesite',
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

  it('lists only files that still need it', () => {
    const stale = [...Object.keys(NO_HELP), ...Object.keys(OWN_CLOSE)].filter(
      (p) => !files.some((f) => f.path === p),
    );
    expect(stale).toEqual([]);
  });
});
