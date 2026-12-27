// Line + label plumbing shared by the Mermaid dialect parsers (docs/specs/020-import-export/mermaid.md):
// the flowchart parser (mermaid.ts), the state-diagram parser
// (mermaid-state.ts), and the ER parser (mermaid-er.ts) all clean lines,
// read id tokens, and decode labels the same way. Internal module, not
// re-exported from the package index — the public surface is parseMermaid.

import type { DiagramGraph, GraphCluster } from './graph-authoring';
import { joinOpenLines } from './mermaid-source';

export type MermaidDirection = 'TB' | 'LR';

export type ParseMermaidResult =
  // `folded`: subgraphs nested in another, folded into their outer one. `unread`: the flowchart statements the
  // parser could not read to their end, skipped.
  | {
      ok: true;
      graph: DiagramGraph;
      direction: MermaidDirection;
      folded?: number;
      unread?: string[];
    }
  | { ok: false; error: string };

// TD/TB (and BT, folded) → TB; LR/RL → LR. Anything else → TB.
export function directionOf(token: string | undefined): MermaidDirection {
  const t = (token ?? '').toUpperCase();
  return t === 'LR' || t === 'RL' ? 'LR' : 'TB';
}

// Strip trailing %% comments and statement-terminating semicolons, then trim.
// A `%%` inside a double-quoted label is text, not a comment (Mermaid lexes a
// quoted string as one token), so `A["50%% done"]` keeps its label.
//
// Deliberately scans instead of using /%%.*$/ and /;+\s*$/. Both of those are
// unanchored, so on a line the tail doesn't match the engine retries from every
// offset, which is quadratic in the line length: a pasted diagram of a few
// thousand '%%' or ';' characters would lock the importing tab. Indexing and a
// reverse scan do the same job in one pass.
export function cleanLine(rawLine: string): string {
  const commentAt = commentStart(rawLine);
  const body = commentAt === -1 ? rawLine : rawLine.slice(0, commentAt);

  const trimmed = body.trim();
  let end = trimmed.length;
  while (end > 0 && trimmed.charCodeAt(end - 1) === SEMICOLON && !endsEntity(trimmed, end - 1))
    end -= 1;
  return trimmed.slice(0, end).trim();
}

// Whether the `;` at `at` closes one of Mermaid's entity codes (`#35;`, `#quot;`) rather than a statement.
function endsEntity(s: string, at: number): boolean {
  let i = at - 1;
  while (i >= 0 && at - i <= ENTITY_MAX && /[a-z\d]/i.test(s[i]!)) i -= 1;
  return i < at - 1 && s[i] === '#';
}
const ENTITY_MAX = 12;
// A styling statement: its `#f9f;` is a colour and the statement's end, never an entity code.
const STYLING_RE = /^\s*(?:style|classDef|linkStyle)\s/;

const SEMICOLON = ';'.charCodeAt(0);

/** A Mermaid text with each Unicode line or paragraph separator (U+2028, U+2029: pasted from a chat or a PDF) as a
 *  space. Mermaid does not end a statement at one, and a pattern's `.` stops at one, so a title or a label holding it
 *  lost its frame, its transition or its whole diagram. */
export const withoutSeparators = (text: string): string => text.replace(/[\u2028\u2029]/g, ' ');

// The statements of a Mermaid text, one a line. Mermaid ends a statement at a newline or a `;`, so
// `graph TD; A-->B; B-->C;` (the form its own docs often use) is three lines here. A `;` inside a label (quoted, in a
// node's brackets or an edge's `|…|`) is label text and never splits: our own export writes `#35;124;` there. Nor does one
// closing an entity code in unbracketed text (`A --> B : say #quot;hi#quot;`). A quoted label or an `id@{ … }` body
// written over several lines is one statement (mermaid-source.ts).
export function mermaidStatements(text: string): string[] {
  const out: string[] = [];
  for (const raw of joinOpenLines(withoutSeparators(text).split('\n'))) {
    const styling = STYLING_RE.test(raw);
    let start = 0;
    let quoted = false;
    let piped = false;
    let depth = 0;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (c === '"') quoted = !quoted;
      if (quoted) continue;
      if (c === '|') piped = !piped;
      else if (c === '[' || c === '(' || c === '{') depth += 1;
      else if (c === ']' || c === ')' || c === '}') depth = Math.max(0, depth - 1);
      else if (c === ';' && !piped && depth === 0 && (styling || !endsEntity(raw, i))) {
        out.push(raw.slice(start, i));
        start = i + 1;
      }
    }
    out.push(raw.slice(start));
  }
  return out;
}

// Mermaid's markdown string, `"\`**bold** text\`"`: the backticks and the emphasis marks are Mermaid's formatting,
// not the label's words.
function plainMarkdownString(label: string): string {
  if (label.length < 2 || !label.startsWith('`') || !label.endsWith('`')) return label;
  return label
    .slice(1, -1)
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^*_\w])([*_])(\S(?:.*?\S)?)\2(?![*_\w])/g, '$1$3');
}
const QUOTE = '"'.charCodeAt(0);
const PERCENT = '%'.charCodeAt(0);

// Index of the first `%%` outside a double-quoted run, or -1. One pass.
function commentStart(line: string): number {
  let quoted = false;
  for (let i = 0; i < line.length - 1; i += 1) {
    const c = line.charCodeAt(i);
    if (c === QUOTE) quoted = !quoted;
    else if (!quoted && c === PERCENT && line.charCodeAt(i + 1) === PERCENT) return i;
  }
  return -1;
}

// Mermaid's numeric entity code (`#124;` is `|`, `#37;` is `%`), as Mermaid
// itself decodes it; a number past Unicode stays as written.
function decodeEntityCode(code: string, digits: string): string {
  const n = Number(digits);
  return n <= 0x10ffff ? String.fromCodePoint(n) : code;
}

// Mermaid's named entity codes (`#quot;`, as its docs write a quote in a label). A name outside these stays as written.
const NAMED_ENTITIES: Record<string, string> = {
  quot: '"',
  amp: '&',
  lt: '<',
  gt: '>',
  nbsp: '\u00a0',
  apos: "'",
  hellip: '\u2026',
  ndash: '\u2013',
  mdash: '\u2014',
  copy: '\u00a9',
  reg: '\u00ae',
  trade: '\u2122',
  hearts: '\u2665',
};

// The HTML a Mermaid label carries for its looks. Mermaid renders these, so they are never the label's words.
const INLINE_TAGS = 'b|i|u|s|em|strong|small|big|sub|sup|code|span|font|center|mark|del|ins';
const BLOCK_TAGS = 'p|div|h[1-6]';
const TAG_RE = new RegExp(`<(/?)(${INLINE_TAGS}|${BLOCK_TAGS})(?:\\s[^<>]*)?>`, 'g');
const BLOCK_RE = new RegExp(`^(?:${BLOCK_TAGS})$`);

// Formatting tags dropped, a block's end a line break. Only a tag the label also closes: `List<b>` keeps its words.
function withoutHtmlTags(label: string): string {
  if (!label.includes('</')) return label;
  const closed = new Set<string>();
  for (const m of label.matchAll(TAG_RE)) if (m[1]) closed.add(m[2]!);
  return label
    .replace(TAG_RE, (tag, slash: string, name: string) =>
      !closed.has(name) ? tag : slash && BLOCK_RE.test(name) ? '\n' : '',
    )
    .trim();
}

// Mermaid's icon marks (`fa:fa-car Car`), drawn as a glyph there: dropped, or the icon's own name when the label is
// nothing else.
function withoutIconMarks(label: string): string {
  if (!label.includes(':fa-')) return label;
  const words = label.replace(/\bfa[a-z]?:fa-[\w-]+[ \t]*/g, '').trim();
  return (
    words || label.replace(/\bfa[a-z]?:fa-([\w-]+)/g, (_, name: string) => name.replace(/-/g, ' '))
  );
}

// The entities HTML writes in a label, `&lt;` and `&#39;` alike; `&amp;` is left for last, so `&amp;lt;` reads `&lt;`.
function decodeHtmlEntities(s: string): string {
  return s.replace(/&(?:#(\d{1,7})|([a-z]{2,6}));/gi, (code, digits?: string, name?: string) => {
    if (digits !== undefined) return decodeEntityCode(code, digits);
    const known = name!.toLowerCase();
    return known === 'amp' ? code : (NAMED_ENTITIES[known] ?? code);
  });
}

/** What the export writes as `#60;` so the label reads back as typed: the `<` of a tag the import would drop. */
export const HTML_TAG_START_RE = new RegExp(
  `<(?=br\\s*/?>|/?(?:${INLINE_TAGS}|${BLOCK_TAGS})(?:\\s[^<>]*)?>)`,
  'gi',
);

// Label text -> element label: strip surrounding quotes, turn line breaks (`<br>`, or Mermaid's `\n` written out)
// into real newlines, drop formatting tags and icon marks, decode the entities the export emits.
export function decodeLabel(s: string): string {
  let t = s.trim();
  if (t.startsWith('"') && t.endsWith('"') && t.length >= 2) t = t.slice(1, -1);
  // A blank quoted label (`n1[" "]`, how the export writes an unlabelled node) is no label.
  if (!t.trim()) return '';
  const broken = plainMarkdownString(t).replace(/<br\s*\/?>|\\n/gi, '\n');
  return decodeEntities(decodeHtmlEntities(withoutIconMarks(withoutHtmlTags(broken)))).replace(
    /&amp;/g,
    '&',
  );
}

// Mermaid's entity codes in `s`, numeric (`#124;`) and named (`#quot;`), decoded.
export function decodeEntities(s: string): string {
  return s.replace(/#(?:(\d+)|([a-z]+));/gi, (code, digits?: string, name?: string) =>
    digits !== undefined
      ? decodeEntityCode(code, digits)
      : (NAMED_ENTITIES[name!.toLowerCase()] ?? code),
  );
}

// Read the id token at the front (letters, digits, _, made of the chars
// Mermaid allows in a bare id). Letters and digits in any script, as Mermaid's
// own ids take them (`Ä --> Ö`, `开始 --> 结束`): ASCII only cut `node_é` to `node_`
// and dropped its edge. A `-` joins words of an id (`api-gateway`), as Mermaid's NODE_STRING takes one not followed
// by `-`, `>` or `.`, so the dashes of an edge (`a-->b`, `a-.->b`, `a---b`) still end it. A `.` or `/` joins words
// of one too (`src/app.ts`), never ends it. Returns null if none.
export function readId(s: string): { id: string; rest: string } | null {
  const m =
    /^\s*([\p{L}\p{M}\p{N}_](?:[\p{L}\p{M}\p{N}_]|-(?=[^>\-.\s])|[./](?=[\p{L}\p{N}_]))*)/u.exec(s);
  return m ? { id: m[1]!, rest: s.slice(m[0].length) } : null;
}

// Subgraphs and composite states nested past GROUP_NEST_MAX fold into their innermost drawn one (`foldedInto`: each folded id by the cluster it
// folded into). An edge naming a folded id would mint a stray box for it, so the box goes and the id is answered with
// the frame it folded into. A node written out under the id stays a node; so does the box when the outer cluster
// holds nothing else (it draws no frame, and the edge needs a target). Call before framedClusters.
export function foldedEdgeEnds(
  foldedInto: ReadonlyMap<string, string>,
  implicit: ReadonlySet<string>,
  nodes: Map<string, unknown>,
  clusters: GraphCluster[],
): Map<string, string> {
  // Clusters by id, looked up rather than scanned: a scan per folded id was quadratic in the clusters.
  const byId = new Map(clusters.map((c) => [c.id, c]));
  const strays = new Set<string>();
  for (const id of foldedInto.keys())
    if (implicit.has(id) && nodes.has(id) && !byId.has(id)) strays.add(id);
  const toFrame = new Map<string, string>();
  for (const id of strays) {
    const parent = foldedInto.get(id)!;
    const outer = byId.get(parent);
    if (!outer?.members.some((m) => !strays.has(m))) continue;
    toFrame.set(id, parent);
    nodes.delete(id);
  }
  if (toFrame.size) for (const c of clusters) c.members = c.members.filter((m) => !toFrame.has(m));
  return toFrame;
}

// Points each edge end that names a folded id at its frame, by the frame's final id (`frameId`, for a frame renamed
// beside a node of its id).
export function pointEdgesAtFrames(
  edges: { from: string; to: string }[],
  toFrame: ReadonlyMap<string, string>,
  frameId: (clusterId: string) => string = (id) => id,
): void {
  if (!toFrame.size) return;
  const end = (id: string) => {
    const parent = toFrame.get(id);
    return parent === undefined ? id : frameId(parent);
  };
  for (const e of edges) {
    e.from = end(e.from);
    e.to = end(e.to);
  }
}

// The clusters that become frames. An arrow may reference a cluster's id (it pins to the frame), and that mention
// auto-created a node with the id: drop it (unless a real node claimed it) so the id resolves to the frame. Only
// for a cluster that BECOMES a frame: an empty one (`subgraph X … end`, `state X { }`) is dropped, so deleting its
// node too would silently erase every arrow touching X. Its auto node stays and the arrows keep a target, under the
// cluster's title: left as its id, an exported empty frame "Backend" came back as a box reading "s1".
export function framedClusters(
  clusters: GraphCluster[],
  implicit: ReadonlySet<string>,
  nodes: Map<string, { label?: string }>,
): GraphCluster[] {
  const surviving = new Set(clusters.filter((c) => c.members.length > 0).map((c) => c.id));
  // The auto nodes that give way to their frames, taken out of every cluster in one pass at the end: a pass over
  // every cluster for each one was quadratic, 20 s for 20,000 composite states each named by a transition.
  const framedIds = new Set<string>();
  for (const c of clusters) {
    const auto = !surviving.has(c.id) && implicit.has(c.id) ? nodes.get(c.id) : undefined;
    if (auto && c.label) auto.label = c.label;
    if (surviving.has(c.id) && implicit.has(c.id) && nodes.has(c.id)) {
      nodes.delete(c.id);
      framedIds.add(c.id);
    }
  }
  if (framedIds.size)
    for (const c of clusters) c.members = c.members.filter((m) => !framedIds.has(m));
  return clusters.filter((c) => c.members.length > 0);
}

// A node written out with a drawn cluster's id keeps the id (edges naming it meant the node); the frame takes a fresh
// one (`<id><suffix>`, numbered past any taken), so neither is lost to the other's element id: sharing it, the layout
// drew the cluster's members twice. A parent lists its renamed child by the new id. `frameId` maps each drawn
// cluster's id as written to its final one, for pointEdgesAtFrames. Call on framedClusters' (nested) output.
export function framesBesideNodes(
  framed: GraphCluster[],
  allClusters: readonly GraphCluster[],
  nodes: ReadonlyMap<string, unknown>,
  isChild: (member: string, parent: string) => boolean,
  suffix: string,
): { clusters: GraphCluster[]; frameId: (clusterId: string) => string } {
  const allIds = new Set(allClusters.map((c) => c.id));
  const renamed = new Map<string, string>();
  for (const c of framed) {
    if (!nodes.has(c.id)) continue;
    let id = `${c.id}${suffix}`;
    for (let n = 2; nodes.has(id) || allIds.has(id); n += 1) id = `${c.id}${suffix}${n}`;
    renamed.set(c.id, id);
  }
  if (!renamed.size) return { clusters: framed, frameId: (id) => id };
  return {
    clusters: framed.map((c) => ({
      ...c,
      id: renamed.get(c.id) ?? c.id,
      members: c.members.map((m) => (isChild(m, c.id) ? (renamed.get(m) ?? m) : m)),
    })),
    frameId: (id) => renamed.get(id) ?? id,
  };
}

// Mermaid's accessibility statements, `accTitle: …`, `accDescr: …` and the `accDescr { … }` block: they describe the
// diagram for a screen reader, never a node. Feed each cleaned line through; true while the line is one to skip.
// `open` carries a block across lines.
export function accessibilityLine(line: string, open: { block: boolean }): boolean {
  if (open.block) {
    if (line.endsWith('}')) open.block = false;
    return true;
  }
  if (/^acc(?:Title|Descr)\s*:/i.test(line)) return true;
  if (/^accDescr\s*\{/i.test(line)) {
    open.block = !line.endsWith('}');
    return true;
  }
  return false;
}
