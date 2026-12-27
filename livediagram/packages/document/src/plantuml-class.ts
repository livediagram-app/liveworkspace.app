// A PlantUML class diagram read into a graph of records (docs/specs/020-import-export/plantuml-import.md "Class"):
// each class an Entity element with its members as rows, as an ER import's tables are, its relations arrows whose
// decorated end (a triangle, a diamond) is the arrow's end, packages and namespaces as frames.

import { entityKeyOf } from '@liveworkspace/element-model/entity-fields';
import { cutText } from '@liveworkspace/model-core/text-cut';
import type { EntityField } from './data-shapes';
import type { DiagramGraph } from './graph-authoring';
import { edgeOf, linkLabel, PlantUmlGraph, readLink } from './plantuml-links';
import {
  blockLines,
  firstWord,
  isEndOf,
  plainText,
  readAlias,
  readName,
  skipSpaces,
  skipStyle,
  withoutDecoration,
} from './plantuml-scan';

export type PlantUmlClassRead = {
  graph: DiagramGraph;
  direction: 'down' | 'right';
  folded: number;
  skipped: string[];
};

const KINDS = new Set([
  'class',
  'interface',
  'enum',
  'annotation',
  'struct',
  'exception',
  'record',
  'protocol',
  'dataclass',
  'metaclass',
  'stereotype',
  'entity',
  'circle',
]);
// A row of a class body cut to this many characters, as a long label is.
const ROW_MAX = 200;
const SEPARATORS = ['--', '..', '==', '__'];

const MODIFIER_RE = /\{(?:static|abstract|classifier|field|method)\} ?/gi;

// The colon between a member's name and its type: the first outside brackets, so a parameter's own type
// (`login(user: string): bool`) is never taken for the member's.
function typeColon(text: string): number {
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]!;
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') depth = Math.max(0, depth - 1);
    else if (c === ':' && depth === 0) return i;
  }
  return -1;
}

// An entity's row, `*id : number <<generated>>` or `email : text <<FK>>`: the `*` that marks it mandatory goes, and a
// PK, FK or UK stereotype is the row's key.
function entityRow(member: string): EntityField | null {
  const text = member.trim().replace(/^\*\s*/, '');
  const field = fieldOf(withoutDecoration(text));
  if (!field) return null;
  const key = entityKeyOf(
    [...text.matchAll(/<<([^<>]*)>>/g)].flatMap((m) => m[1]!.split(',').map((w) => w.trim())),
  );
  return key ? { ...field, key } : field;
}

// A member row: `name : type` fills both, anything else is the row's name as written; `{static}` and its kin go,
// wherever on the row they stand.
function fieldOf(member: string): EntityField | null {
  let text = member.replace(MODIFIER_RE, '').trim();
  if (!text || SEPARATORS.some((s) => text.startsWith(s))) return null;
  text = cutText(text, ROW_MAX);
  const colon = typeColon(text);
  // A method's return type (`+name() : int`) and a field's type (`id : UUID`) both sit after the colon.
  if (colon > 0 && !text.includes('::')) {
    const name = text.slice(0, colon).trim();
    const type = text.slice(colon + 1).trim();
    if (name && type) return { name, type };
  }
  return { name: text };
}

type Declaration = {
  id: string;
  label: string;
  entity: boolean;
  // `extends` parents drawn solid, `implements` ones dashed (a realization).
  parents: { name: string; dashed: boolean }[];
  opens: boolean;
  inline: string[];
};

// `abstract class "Long" as L<T> <<entity>> extends Base implements A, B {`, read word by word.
function readDeclaration(line: string): Declaration | null {
  const word = firstWord(line);
  let rest = line.slice(word.length).trim();
  let kind = word;
  if (word === 'abstract') {
    const next = firstWord(rest);
    kind = 'abstract';
    if (next === 'class') rest = rest.slice(5).trim();
  } else if (!KINDS.has(word)) return null;
  // A one-line body, `class A { +x }`.
  const brace = rest.indexOf('{');
  const inline: string[] = [];
  let opens = false;
  if (brace !== -1) {
    const close = rest.lastIndexOf('}');
    if (close > brace) inline.push(...rest.slice(brace + 1, close).split(';'));
    else opens = true;
    rest = rest.slice(0, brace).trim();
  }
  const body = withoutDecoration(rest);
  const name = readName(body, 0);
  if (!name) return null;
  let id = name.name;
  let label = name.name;
  let i = name.end;
  const alias = readAlias(body, i);
  if (alias) {
    if (alias.quoted && !name.quoted) label = alias.name;
    else id = alias.name;
    i = alias.end;
  }
  // Generics, `<T>`, belong to the name shown.
  i = skipSpaces(body, i);
  if (body[i] === '<') {
    const close = body.indexOf('>', i);
    if (close !== -1) {
      label += body.slice(i, close + 1);
      i = close + 1;
    }
  }
  const parents: { name: string; dashed: boolean }[] = [];
  let dashed = false;
  for (const part of body.slice(i).trim().split(' ')) {
    const lower = part.toLowerCase();
    if (lower === 'extends' || lower === 'implements') {
      dashed = lower === 'implements';
      continue;
    }
    for (const p of part.split(',')) {
      // A word that reads as nothing (`\n`) names no parent: an edge to an empty id.
      const name = plainText(p);
      if (name) parents.push({ name, dashed });
    }
  }
  // An entity of an ER diagram is a table: its name alone, as an ER import's are.
  const title =
    kind === 'class' || kind === 'entity' ? plainText(label) : `«${kind}» ${plainText(label)}`;
  return { id, label: title, entity: kind === 'entity', parents, opens, inline };
}

// A link may name a member (`Order::bookId --> Book::id`): the line runs between the classes.
function skipMember(line: string, i: number): number {
  if (!line.startsWith('::', i)) return i;
  return readName(line, i + 2)?.end ?? i;
}

// `A "1" *-- "many" B : label`: both ends, their multiplicities and the link, or null.
function readRelation(
  line: string,
): { a: string; b: string; edge: ReturnType<typeof edgeOf> } | null {
  const a = readName(line, 0);
  if (!a) return null;
  let i = skipMember(line, a.end);
  let aMult: string | undefined;
  const maybeMult = readName(line, i);
  if (maybeMult?.quoted && readLink(line, maybeMult.end)) {
    aMult = maybeMult.name;
    i = maybeMult.end;
  }
  const link = readLink(line, i);
  if (!link) return null;
  i = link.end;
  let bMult: string | undefined;
  let b = readName(line, i);
  if (b?.quoted) {
    const after = readName(line, b.end);
    if (after) {
      bMult = b.name;
      b = after;
    }
  }
  if (!b) return null;
  i = skipSpaces(line, skipStyle(line, skipMember(line, b.end)));
  if (i < line.length && line[i] !== ':') return null;
  if (link.hidden) return { a: a.name, b: b.name, edge: { from: '', to: '' } };
  const text = i < line.length ? linkLabel(plainText(line.slice(i + 1))) : '';
  const edge = edgeOf(a.name, b.name, link);
  // Multiplicities in the arrow's own order, joined to the label.
  const turned = edge.from !== a.name;
  const [fromMult, toMult] = turned ? [bMult, aMult] : [aMult, bMult];
  const mult = fromMult && toMult ? `${fromMult} to ${toMult}` : (fromMult ?? toMult ?? '');
  const label = text && mult ? `${text} (${mult})` : text || mult;
  return { a: a.name, b: b.name, edge: label ? { ...edge, label } : edge };
}

const NOTE_WORDS = new Set(['note', 'hnote', 'rnote']);

export type ElementNote = {
  target: string | null;
  text: string;
  next: number;
  // A floating note's own name, `note "text" as N`.
  alias?: string;
};

/** The floating notes a diagram names, each reported as skipped until a link pins it to an element. */
export class FloatingNotes {
  private readonly byAlias = new Map<string, { line: string; text: string }>();
  private readonly skipped: string[];

  constructor(skipped: string[]) {
    this.skipped = skipped;
  }

  add(line: string, note: ElementNote): void {
    this.skipped.push(line);
    if (note.alias) this.byAlias.set(note.alias, { line, text: note.text });
  }

  /** The text a link between `a` and `b` pins and the element it is about, when one end names a floating note. */
  pin(a: string, b: string): { to: string; text: string } | null {
    const at = this.byAlias.has(a) ? a : this.byAlias.has(b) ? b : null;
    if (at === null) return null;
    const { line, text } = this.byAlias.get(at)!;
    const said = this.skipped.indexOf(line);
    if (said !== -1) this.skipped.splice(said, 1);
    return { to: at === a ? b : a, text };
  }
}

/** The note's target and text from `note left of A : text` (or a block to `end note`); floating notes give null. */
export function readElementNote(
  lines: readonly string[],
  i: number,
  // How the target after `of` is named: a bare or quoted name here; a component diagram's reader also takes its short
  // forms (`[Web App]`, `(Use case)`, `:Actor:`).
  readTarget: (head: string, at: number) => string | null = (head, at) =>
    readName(head, at)?.name ?? null,
): ElementNote | null {
  const line = lines[i]!;
  const word = firstWord(line);
  if (!NOTE_WORDS.has(word)) return null;
  const colon = line.indexOf(':');
  const head = withoutDecoration(
    colon === -1 ? line.slice(word.length) : line.slice(word.length, colon),
  ).trim();
  let text: string;
  let next = i + 1;
  if (colon === -1) {
    // `note "text" as N` is a floating note on one line; anything else runs to `end note`.
    if (head.startsWith('"')) {
      const quoted = readName(head, 0);
      const alias = quoted ? readAlias(head, quoted.end) : null;
      return {
        target: null,
        text: plainText(quoted ? quoted.name : head),
        next,
        ...(alias ? { alias: alias.name } : {}),
      };
    }
    const block = blockLines(lines, i, (l) => isEndOf(l, 'note'));
    text = block.body.map(plainText).join('\n');
    next = block.next;
    // `note as N` … `end note`.
    const alias = readAlias(head, 0);
    if (alias) return { target: null, text, next, alias: alias.name };
  } else text = plainText(line.slice(colon + 1));
  const lower = head.toLowerCase();
  const of = lower.indexOf(' of ');
  if (of === -1 || lower.startsWith('on link')) return { target: null, text, next };
  return { target: readTarget(head, of + 4), text, next };
}

/** A PlantUML class diagram's statements read into a graph. */
export function readPlantUmlClass(lines: readonly string[]): PlantUmlClassRead {
  const g = new PlantUmlGraph();
  const skipped: string[] = [];
  const touch = (id: string, declared = false) =>
    g.node(id, () => ({ label: id, fields: [] }), declared);
  // What each `}` closes, innermost last: a class body or a package.
  const open: ('body' | 'package')[] = [];
  let body: { fields: EntityField[]; row: (member: string) => EntityField | null } | null = null;
  // A floating note by its alias (`note "text" as N`), until a link pins it to a class: `N .. Order`.
  const floating = new FloatingNotes(skipped);
  let direction: 'down' | 'right' = 'down';

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (body) {
      if (line === '}' || line.startsWith('}')) {
        body = null;
        open.pop();
        continue;
      }
      const field = body.row(line);
      if (field) body.fields.push(field);
      continue;
    }
    if (line === '}') {
      if (open.pop() === 'package') g.nest.close();
      continue;
    }
    const word = firstWord(line);
    const lower = line.toLowerCase();
    if (lower === 'left to right direction') {
      direction = 'right';
      continue;
    }
    if (lower === 'top to bottom direction') continue;
    if (word === 'package' || word === 'namespace') {
      const rest = withoutDecoration(line.slice(word.length).replaceAll('{', ''));
      const name = readName(rest, 0);
      if (!name || !line.endsWith('{')) {
        skipped.push(line);
        continue;
      }
      const alias = readAlias(rest, name.end);
      g.nest.open(alias ? alias.name : name.name, plainText(name.name));
      open.push('package');
      continue;
    }
    const note = readElementNote(lines, i);
    if (note) {
      i = note.next - 1;
      if (note.target && g.nodes.has(note.target)) g.note(note.target, note.text);
      else floating.add(line, note);
      continue;
    }
    const declared = readDeclaration(line);
    if (declared) {
      const n = touch(declared.id, true);
      n.label = declared.label;
      const fields = n.fields ?? [];
      const row = declared.entity ? entityRow : fieldOf;
      for (const member of declared.inline) {
        const f = row(member);
        if (f) fields.push(f);
      }
      n.fields = fields;
      for (const parent of declared.parents) {
        touch(parent.name);
        g.edges.push({
          from: declared.id,
          to: parent.name,
          head: 'triangle-hollow',
          ...(parent.dashed ? { line: 'dashed' as const } : {}),
        });
      }
      if (declared.opens) {
        body = { fields, row };
        open.push('body');
      }
      continue;
    }
    const relation = readRelation(line);
    if (relation) {
      const noted = floating.pin(relation.a, relation.b);
      if (noted) {
        touch(noted.to);
        g.note(noted.to, noted.text);
        continue;
      }
      // A `[hidden]` link draws no line, but both its classes are still drawn, as PlantUML draws them.
      touch(relation.a);
      touch(relation.b);
      if (relation.edge.from !== '') g.edges.push(relation.edge);
      continue;
    }
    // `Name : member`, a member written outside its class's body.
    const owner = readName(line, 0);
    if (owner) {
      const at = skipSpaces(line, owner.end);
      if (line[at] === ':') {
        const f = fieldOf(line.slice(at + 1));
        if (f) touch(owner.name).fields!.push(f);
        continue;
      }
    }
    skipped.push(line);
  }
  const done = g.finish();
  return {
    graph: {
      nodes: done.nodes,
      edges: done.edges,
      ...(done.clusters.length ? { clusters: done.clusters } : {}),
    },
    direction,
    folded: done.folded,
    skipped,
  };
}
