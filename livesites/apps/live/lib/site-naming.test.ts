// What a person makes in livesites is a Site (docs/specs/003-system-architecture/domain-language.md "Site"): every word
// the editor shows says Site, never "design", though the code keeps the fork's design model (`/site/<id>`,
// `apiNoun: 'design'`, the `designs` API paths, identifiers such as `siteList`). This guard reads the editor's
// copy, its string literals and JSX text, and fails on "design" used as the item noun. "document" is guarded for the
// whole product by packages/design/src/site-naming.test.ts.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const app = join(__dirname, '..');

// The editor's own source, tracked or new: its tests and the Playwright specs are not copy a person reads.
const sources = () =>
  execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
    cwd: app,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\0')
    .filter(
      (f) =>
        /\.(ts|tsx)$/.test(f) &&
        !/\.test\.tsx?$/.test(f) &&
        !f.startsWith('e2e/') &&
        existsSync(join(app, f)),
    );

type Mode = 'code' | 'line' | 'block' | "'" | '"' | '`';

/**
 * The copy on each line of a source: its string literals (a template literal's text, not its `${}` code) and its
 * JSX text. Comments are left out: they explain the code, which keeps the fork's word. A plain or JSX string ends
 * at its line, so a stray apostrophe in JSX text never swallows the rest of the file.
 */
function copyByLine(src: string): string[] {
  const lines = src.split('\n');
  const strings: string[][] = lines.map(() => []);
  const code: string[] = lines.map(() => '');
  // Each open `${` of a template literal, with the depth of the braces opened since.
  const holes: number[] = [];
  let mode: Mode = 'code';
  let buf = '';
  let line = 0;
  const close = () => {
    strings[line]!.push(buf);
    buf = '';
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    const next = src[i + 1];
    if (c === '\n') {
      if (mode === 'line') mode = 'code';
      if (mode === "'" || mode === '"') {
        close();
        mode = 'code';
      }
      if (mode === '`') close();
      line++;
      continue;
    }
    if (mode === 'line') continue;
    if (mode === 'block') {
      if (c === '*' && next === '/') {
        mode = 'code';
        i++;
      }
      continue;
    }
    if (mode === 'code') {
      if (c === '/' && next === '/' && src[i - 1] !== ':') mode = 'line';
      else if (c === '/' && next === '*') {
        mode = 'block';
        i++;
      } else if (c === "'" || c === '"' || c === '`') mode = c;
      else if (c === '{' && holes.length > 0) holes[holes.length - 1]!++;
      else if (c === '}' && holes.length > 0 && holes[holes.length - 1] === 0) {
        holes.pop();
        mode = '`';
      } else {
        if (c === '}' && holes.length > 0) holes[holes.length - 1]!--;
        code[line] += c;
      }
      continue;
    }
    if (c === '\\') {
      buf += next ?? '';
      i++;
    } else if (mode === '`' && c === '$' && next === '{') {
      close();
      holes.push(0);
      mode = 'code';
      i++;
    } else if (c === mode) {
      close();
      mode = 'code';
    } else buf += c;
  }
  return lines.map((_, n) => {
    const rest = code[n]!;
    // JSX text: words between a tag's `>` and the next `<`, or a line of words alone between tags.
    const between = [...rest.matchAll(/>([^<>{}=;]+)</g)].map((m) => m[1]!);
    const alone = /^[^=(){};<>[\]]*$/.test(rest) && /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(rest);
    return [...strings[n]!, ...between, ...(alone ? [rest] : [])].join(' \u2016 ');
  });
}

// What is code inside a string, not copy: a path, a module or a slug the word is joined into (`/sites/<id>`,
// `@/lib/recent-sites-snapshot`, `exporting-designs`), and a quoted identifier standing alone (a collection, a
// settings section id).
const CODE = /[\w@./-]*(?:[-/_.@]designs?\b|designs?[-/_.](?=[\w@]))[\w@./-]*/gi;
const IDENTIFIER = /(?:^|\u2016)\s*designs?\s*(?=\u2016|$)/g;

// "design" as the item: after a word that points at one ("this design", "your designs"), possessive ("the design's
// name"), or plural ("Filter designs"). "Design" as a panel, a system or tokens is not the item.
const ITEM_NOUN =
  /\b(?:a|an|the|this|that|your|my|their|our|new|untitled|each|every|whole|shared|team|open|current|another|which|any|no|one|of|its|other)\s+designs?\b(?!\s+(?:panel|system|tokens?|tools?|language))|\bdesigns?(?:'s|’s)\b|\bdesigns\b/gi;
// A Title Case label acting on the item: "Sync Design", "New Design", "Edit Your Design".
const ITEM_LABEL =
  /\b(?:New|Open|Edit|Delete|Rename|Duplicate|Sync|Share|Copy|Move|Trash|Restore|Export|Import|Save|Leave|Find|Search|All|My|Untitled|This|Your|Recent|Shared|Team|Other)\s+Designs?\b/g;

/** The Connected sections' own words, which name livedesign's items (site-editor.md "Connected"). */
const CONNECTED = /(^|\/)components\/site\/connected\//;

function itemWords(copy: string): string[] {
  const words = copy.replace(CODE, '').replace(IDENTIFIER, '\u2016');
  // A Title Case label is an item noun too: counted once.
  return [...new Set([...(words.match(ITEM_NOUN) ?? []), ...(words.match(ITEM_LABEL) ?? [])])];
}

describe('the editor calls what a person makes a Site', () => {
  const files = sources();

  it('never "design" as the item noun, in a label, a message or a description', () => {
    const found: string[] = [];
    for (const file of files) {
      copyByLine(readFileSync(join(app, file), 'utf8')).forEach((copy, i) => {
        // Connected content names other apps' items by their own nouns: livedesign's are designs.
        if (
          CONNECTED.test(file) &&
          /^No designs yet$/.test(copy.trim().replace(/^['"`]|['"`],?$/g, ''))
        )
          return;
        for (const word of itemWords(copy)) found.push(`${file}:${i + 1} ${word}`);
      });
    }
    expect(found).toEqual([]);
  });

  it('names the item Site in the labels a person acts on', () => {
    const copy = files.flatMap((f) => copyByLine(readFileSync(join(app, f), 'utf8'))).join('\n');
    for (const label of ['Sync Site', 'New Site', 'Share This Site', 'Duplicate this site']) {
      expect(copy, label).toContain(label);
    }
  });
});

describe('the copy the guard reads', () => {
  const words = (src: string) => copyByLine(src).flatMap(itemWords);

  it('catches "design" as the item in strings, template literals and JSX text', () => {
    expect(words("const title = 'Couldn’t create the design';")).toEqual(['the design']);
    expect(words("const label = 'Sync Design';")).toEqual(['Sync Design']);
    expect(words('<Gate tool="Share This Design" />')).toEqual(['This Design']);
    expect(words('<input placeholder="Filter designs…" />')).toEqual(['designs']);
    expect(words('const m = `Couldn’t sync ${name ?? "this design"}. Try again.`;')).toEqual([
      'this design',
    ]);
    expect(words('<p>Make another design to link to it.</p>')).toEqual(['another design']);
    expect(words('<PanelNote>\n  Couldn’t load the parts of this design.\n</PanelNote>')).toEqual([
      'this design',
    ]);
    expect(words("const t = 'The design’s colours';")).toEqual(['The design']);
    expect(words("const t = 'Open this design.';")).toEqual(['this design']);
    expect(words("import x from '@/lib/recent-sites-snapshot';")).toEqual([]);
  });

  it('leaves the code, the comments and the Design panel alone', () => {
    expect(words('const url = `${API_BASE}/sites/${id}`;')).toEqual([]);
    expect(words("const c = { collection: 'designs' };")).toEqual([]);
    expect(words('const { designs, teamSites } = input;')).toEqual([]);
    expect(words('// Opens this design in a new tab.\nconst a = 1;')).toEqual([]);
    expect(words("const t = 'Design';")).toEqual([]);
    expect(words("const t = 'Open the design panel';")).toEqual([]);
  });
});
