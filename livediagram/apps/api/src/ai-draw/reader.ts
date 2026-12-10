// Draw with AI's reader (docs/specs/024-agents/ai-drawing.md "What the AI is sent and what it may answer"; blueprint
// ai-drawing.md "The reader"): the model's reply is untrusted text, read strictly into the words to show, the summary,
// and one graph or one block of edit operations. Anything off the shape is a problem the AI is told about on the next
// ask, never guessed at. Pure.
import {
  AI_DRAW_REPLY_MAX,
  AI_DRAW_TITLE_MAX,
  CHANGESET_SUMMARY_MAX,
} from '@livediagram/api-schema';
import { isBpmnSymbol, isRecord, resolveGraphInput, type GraphInput } from '@livediagram/document';
import {
  formatRejections,
  parseEditOperations,
  type EditOperation,
} from '@livediagram/edit-operations';
import { iconsLike, isIconId } from '@liveworkspace/icons/search';

export type AiDrawAnswer = {
  reply: string;
  summary: string;
} & (
  | { graph: GraphInput; bpmn: Map<string, string>; title?: string }
  | { ops: EditOperation[] }
  | { nothing: true }
);

export type AiDrawRead = { ok: true; answer: AiDrawAnswer } | { ok: false; problem: string };

// A reply's longest text read at all: a whole graph of 500 nodes fits well within it.
const REPLY_MAX_CHARS = 120_000;
const TEXT_MAX = 400;
const STYLES = new Set(['flow', 'tree', 'mindmap', 'lanes', 'cycle', 'sequence', 'c4']);
const DIRECTIONS = new Set(['down', 'right']);
const LINES = new Set(['angled', 'curved', 'straight']);
const EDGE_LINES = new Set(['solid', 'dashed', 'thick']);
const TONES = new Set(['strong', 'soft', 'muted', 'plain']);
const C4_KINDS = new Set(['person', 'system', 'container', 'component', 'database', 'external']);

// Control characters out (newlines kept as spaces), whitespace collapsed, cut.
function clean(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  let out = '';
  for (const ch of v) {
    const code = ch.codePointAt(0)!;
    out += code < 32 || code === 127 ? ' ' : ch;
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, max);
}

const optional = (v: unknown, max = TEXT_MAX): string | undefined => {
  const s = clean(v, max);
  return s ? s : undefined;
};

const pick = (v: unknown, allowed: ReadonlySet<string>): string | undefined =>
  typeof v === 'string' && allowed.has(v) ? v : undefined;

/** The one JSON object in a reply, fenced in a code block or bare, from its first `{` to its last `}`. */
export function replyObject(text: string): Record<string, unknown> | null {
  const s = text.slice(0, REPLY_MAX_CHARS);
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const v: unknown = JSON.parse(s.slice(start, end + 1));
    return isRecord(v) ? v : null;
  } catch {
    return null;
  }
}

type Built<T> = { value: T } | { problem: string };

// A graph's nodes, edges and groups, each field read by its own rule; only what the graph engine reads is kept.
function readGraph(
  raw: Record<string, unknown>,
): Built<{ graph: GraphInput; bpmn: Map<string, string> }> {
  if (!Array.isArray(raw.nodes) || raw.nodes.length === 0)
    return { problem: 'graph.nodes must be a non-empty array of nodes' };
  const bpmn = new Map<string, string>();
  const nodes: GraphInput['nodes'] = [];
  for (const [i, n] of raw.nodes.entries()) {
    if (!isRecord(n) || typeof n.id !== 'string' || !n.id.trim())
      return { problem: `graph.nodes[${i}] needs a string "id"` };
    const id = n.id.trim().slice(0, 64);
    const symbol = n.bpmn;
    if (symbol !== undefined && symbol !== null) {
      if (!isBpmnSymbol(symbol)) return { problem: `node "${id}": "bpmn" is not a BPMN symbol` };
      bpmn.set(id, symbol);
    }
    nodes.push({
      id,
      ...(optional(n.label) !== undefined ? { label: optional(n.label)! } : {}),
      ...(optional(n.shape, 40) !== undefined ? { shape: optional(n.shape, 40)! } : {}),
      ...(optional(n.note) !== undefined ? { note: optional(n.note)! } : {}),
      ...(optional(n.group, 64) !== undefined ? { group: optional(n.group, 64)! } : {}),
      ...(optional(n.role, 80) !== undefined ? { role: optional(n.role, 80)! } : {}),
      ...iconOf(optional(n.icon, 64)),
      ...(pick(n.tone, TONES) ? { tone: pick(n.tone, TONES) as 'strong' } : {}),
      ...(pick(n.c4Kind, C4_KINDS) ? { c4Kind: pick(n.c4Kind, C4_KINDS)! } : {}),
      ...(optional(n.tech, 60) !== undefined ? { tech: optional(n.tech, 60)! } : {}),
      ...(optional(n.description) !== undefined ? { description: optional(n.description)! } : {}),
    });
  }
  const edges: GraphInput['edges'] = [];
  for (const [i, e] of (Array.isArray(raw.edges) ? raw.edges : []).entries()) {
    if (!isRecord(e) || typeof e.from !== 'string' || typeof e.to !== 'string')
      return { problem: `graph.edges[${i}] needs string "from" and "to"` };
    edges.push({
      from: e.from.trim(),
      to: e.to.trim(),
      ...(optional(e.label, 80) !== undefined ? { label: optional(e.label, 80)! } : {}),
      ...(pick(e.line, EDGE_LINES) ? { line: pick(e.line, EDGE_LINES) as 'dashed' } : {}),
    });
  }
  const groups: NonNullable<GraphInput['groups']> = [];
  for (const [i, g] of (Array.isArray(raw.groups) ? raw.groups : []).entries()) {
    if (!isRecord(g) || typeof g.id !== 'string' || !g.id.trim())
      return { problem: `graph.groups[${i}] needs a string "id"` };
    groups.push({
      id: g.id.trim().slice(0, 64),
      ...(optional(g.label) !== undefined ? { label: optional(g.label)! } : {}),
      ...(Array.isArray(g.members)
        ? { members: g.members.filter((m): m is string => typeof m === 'string') }
        : {}),
      ...(optional(g.group, 64) !== undefined ? { group: optional(g.group, 64)! } : {}),
    });
  }
  const graph: GraphInput = {
    nodes,
    edges,
    ...(groups.length ? { groups } : {}),
    ...(optional(raw.title, 120) !== undefined ? { title: optional(raw.title, 120)! } : {}),
    ...(pick(raw.style, STYLES) ? { style: pick(raw.style, STYLES) as 'flow' } : {}),
    ...(pick(raw.direction, DIRECTIONS)
      ? { direction: pick(raw.direction, DIRECTIONS) as 'down' }
      : {}),
    ...(pick(raw.lines, LINES) ? { lines: pick(raw.lines, LINES) as 'angled' } : {}),
  };
  // The graph engine's own checks: its size, ids named twice, lanes holding every node.
  const resolved = resolveGraphInput({ graph });
  if (resolved.error) return { problem: `graph: ${resolved.error}` };
  return { value: { graph, bpmn } };
}

// The edit operations, one a line (an array of lines is joined): the engine's parser, its rejection said back.
function readOps(raw: unknown): Built<EditOperation[]> {
  const text = Array.isArray(raw)
    ? raw.filter((l): l is string => typeof l === 'string').join('\n')
    : typeof raw === 'string'
      ? raw
      : null;
  if (text === null) return { problem: '"ops" must be a string of edit operations, one a line' };
  const parsed = parseEditOperations(text);
  if ('errors' in parsed) return { problem: formatRejections(parsed.errors).join('\n') };
  if (parsed.operations.length === 0) return { problem: '"ops" holds no operation' };
  return { value: parsed.operations };
}

/** The reply read, or what was wrong with it. `empty`: the tab holds nothing, so only a graph may answer. */
export function readAiDrawReply(text: string, empty: boolean): AiDrawRead {
  const raw = replyObject(text);
  if (!raw)
    return { ok: false, problem: 'the reply was not one JSON object in the shape asked for' };
  const reply = clean(raw.reply, AI_DRAW_REPLY_MAX);
  const summary = clean(raw.summary, CHANGESET_SUMMARY_MAX);
  const hasGraph = isRecord(raw.graph);
  const hasOps = raw.ops !== undefined && raw.ops !== null && raw.ops !== '';
  if (hasGraph && hasOps) return { ok: false, problem: 'give either "graph" or "ops", not both' };
  if (!hasGraph && !hasOps)
    return reply
      ? { ok: true, answer: { reply, summary, nothing: true } }
      : { ok: false, problem: 'the reply has no "graph", no "ops" and no "reply"' };
  if (hasOps && empty)
    return { ok: false, problem: 'the tab is empty: answer with a "graph", not "ops"' };
  if (hasGraph) {
    const graph = readGraph(raw.graph as Record<string, unknown>);
    if ('problem' in graph) return { ok: false, problem: graph.problem };
    // A create's name for what it drew (ai-drawing.md "Naming"); a missing one is no problem, a stand-in is found.
    const title = clean(raw.title, AI_DRAW_TITLE_MAX);
    return { ok: true, answer: { reply, summary, ...graph.value, ...(title ? { title } : {}) } };
  }
  const ops = readOps(raw.ops);
  if ('problem' in ops) return { ok: false, problem: ops.problem };
  return { ok: true, answer: { reply, summary, ops: ops.value } };
}

/** A node's icon as the catalogue knows it: its own id, else the closest line-art or Technology icon its words name
 *  (`postgresql` → postgres), else none, so an unknown id never draws as the missing-icon mark. */
export function iconOf(id: string | undefined): { icon?: string } {
  if (id === undefined) return {};
  if (isIconId(id)) return { icon: id };
  const like = iconsLike(id, 6).find((hit) => !hit.id.startsWith('emoji-'));
  return like ? { icon: like.id } : {};
}
