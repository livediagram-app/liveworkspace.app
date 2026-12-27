// Mermaid sequenceDiagram, read into a sequence (docs/specs/020-import-export/mermaid.md "Sequence diagrams
// (agents)"): participants, messages, activations, notes and fragments, in order, for sequence-layout.ts to draw.
// Pure and linear: one pass over the lines, each matched by anchored, non-backtracking patterns, since the text is
// untrusted (any API token's changeset reaches it).

import { cutText } from '@liveworkspace/model-core/text-cut';
import { mermaidHeaderLine, mermaidSource } from './mermaid-source';
import { accessibilityLine, decodeEntities, withoutSeparators } from './mermaid-shared';

export type SequenceParticipant = { id: string; label: string; actor?: boolean; icon?: string };
export type SequenceMessageKind = 'call' | 'async' | 'reply';
export type SequenceItem =
  | {
      kind: 'message';
      from: string;
      to: string;
      label: string;
      style: SequenceMessageKind;
      // `+` activates the target, `-` deactivates the sender, as Mermaid's markers.
      activate?: boolean;
      deactivate?: boolean;
      // `A<<->>B`: a head at each end.
      both?: boolean;
    }
  | { kind: 'note'; placement: 'over' | 'left' | 'right'; who: string[]; text: string }
  | { kind: 'activate' | 'deactivate'; who: string }
  | { kind: 'fragment'; op: string; label: string }
  | { kind: 'else'; label: string }
  | { kind: 'end' };
export type SequenceDiagram = {
  title?: string;
  autonumber?: boolean;
  participants: SequenceParticipant[];
  items: SequenceItem[];
};

export const SEQUENCE_MAX_PARTICIPANTS = 30;
export const SEQUENCE_MAX_ITEMS = 300;
// A participant's or note's text past this is cut, as graph labels are capped.
const TEXT_MAX = 200;

const FRAGMENTS = new Set(['loop', 'alt', 'opt', 'par', 'critical', 'break']);
const SECTIONS = new Set(['else', 'and', 'option']);
// The arrows, longest first so `-->>` is not read as `->`.
const ARROWS: readonly [string, SequenceMessageKind][] = [
  ['-->>', 'reply'],
  ['->>', 'call'],
  ['--)', 'async'],
  ['-)', 'async'],
  ['--x', 'reply'],
  ['-x', 'call'],
  ['-->', 'reply'],
  ['->', 'call'],
];

// Text as written, Mermaid's entity codes decoded (`I #9829; you`, as its docs write a heart), cut to the cap.
const clip = (t: string) => cutText(decodeEntities(t.trim()), TEXT_MAX);

// Each line is read by prefixes and indexOf, never a backtracking pattern, so a long run of spaces in an agent's text
// costs a line's length (CodeQL "polynomial regular expression").

// The text after `word` and a separator (a colon or white space), trimmed; null when the line does not start so.
export function afterWord(line: string, word: string, separators = ': \t'): string | null {
  if (!line.startsWith(word) || line.length === word.length) return null;
  return separators.includes(line[word.length]!) ? line.slice(word.length + 1).trim() : null;
}

// The first white-space-separated word and what follows it, trimmed.
function splitWord(text: string): [string, string] {
  const t = text.trim();
  const at = t.search(/\s/);
  return at < 0 ? [t, ''] : [t.slice(0, at), t.slice(at).trim()];
}

// A name without the `@{ … }` that ends it. Found from the end: a pattern tried from each `@{` rescanned the line.
function withoutLooks(name: string): string {
  if (!name.endsWith('}')) return name;
  const open = name.indexOf('@{', name.lastIndexOf('}', name.length - 2) + 1);
  return open < 0 ? name : name.slice(0, open);
}

// A participant or actor line: its name, and its alias after "as".
function readDeclared(line: string): { actor: boolean; name: string; alias?: string } | null {
  const [kind, rest] = splitWord(line);
  if ((kind !== 'participant' && kind !== 'actor') || !rest) return null;
  // A name may hold spaces (`participant Web App`), so the alias starts at the word `as`; Mermaid's `@{ … }` after a
  // name is its looks.
  const at = rest.search(/\sas\s/);
  const name = withoutLooks(at < 0 ? rest : rest.slice(0, at)).trim();
  const alias = at < 0 ? '' : rest.slice(at + 4).trim();
  if (!name) return null;
  return { actor: kind === 'actor', name, ...(alias ? { alias } : {}) };
}

const NOTE_PLACES = [
  ['over ', 'over'],
  ['left of ', 'left'],
  ['right of ', 'right'],
] as const;

// A note line: where it sits, over whom, and its text.
function readNote(
  line: string,
): { placement: 'over' | 'left' | 'right'; who: string; text: string } | null {
  const lower = line.toLowerCase();
  if (!lower.startsWith('note ')) return null;
  const rest = line.slice(5).trimStart();
  const place = NOTE_PLACES.find(([p]) => rest.toLowerCase().startsWith(p));
  if (!place) return null;
  const after = rest.slice(place[0].length);
  const colon = after.indexOf(':');
  if (colon <= 0) return null;
  const who = after.slice(0, colon).trim();
  return who ? { placement: place[1], who, text: after.slice(colon + 1).trim() } : null;
}

export function isSequenceDiagram(text: string): boolean {
  return /^sequenceDiagram\b/.test(mermaidHeaderLine(mermaidSource(text).body));
}

export function parseSequenceDiagram(
  text: string,
): { ok: true; diagram: SequenceDiagram } | { ok: false; error: string } {
  const participants: SequenceParticipant[] = [];
  const known = new Map<string, SequenceParticipant>();
  const meet = (id: string, label?: string, actor?: boolean): string => {
    const key = id.trim();
    const had = known.get(key);
    if (had) {
      if (label) had.label = clip(label);
      if (actor) had.actor = true;
      return key;
    }
    const p: SequenceParticipant = {
      id: key,
      label: clip(label ?? key),
      ...(actor ? { actor } : {}),
    };
    known.set(key, p);
    participants.push(p);
    return key;
  };
  const items: SequenceItem[] = [];
  const source = mermaidSource(text);
  let title = source.title === undefined ? undefined : clip(source.title);
  let autonumber = false;
  let started = false;
  const accessibility = { block: false };
  // The blocks open, innermost last: a fragment, whose `end` closes it, or a `rect` / `box` grouping the drawing skips,
  // whose `end` must not close the fragment round it.
  const blocks: ('fragment' | 'skipped')[] = [];
  for (const raw of withoutSeparators(source.body).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('%%')) continue;
    if (!started) {
      if (/^sequenceDiagram\b/.test(line)) started = true;
      continue;
    }
    if (accessibilityLine(line, accessibility)) continue;
    if (line === 'autonumber' || line.startsWith('autonumber ')) {
      autonumber = true;
      continue;
    }
    const titled = afterWord(line, 'title');
    if (titled) {
      title = clip(titled);
      continue;
    }
    // `create participant B` brings one in part way down; the drawing gives it its lifeline from the top.
    const declared = readDeclared(afterWord(line, 'create', ' \t') ?? line);
    if (declared) {
      meet(declared.name, declared.alias, declared.actor);
      continue;
    }
    const activation = /^(activate|deactivate)\s+(\S.*)$/.exec(line);
    if (activation) {
      items.push({ kind: activation[1] as 'activate' | 'deactivate', who: meet(activation[2]!) });
      continue;
    }
    const note = readNote(line);
    // A blank name between the commas names no one (a participant with an empty id is one the server refuses).
    const named = note ? note.who.split(',').filter((w) => w.trim()) : [];
    if (note && named.length) {
      const who = named.map((w) => meet(w));
      items.push({
        kind: 'note',
        placement: note.placement,
        who,
        text: clip(note.text.replace(/<br\s*\/?>/gi, '\n')),
      });
      continue;
    }
    const word = line.split(/\s+/, 1)[0]!.toLowerCase();
    if (word === 'end') {
      if (blocks.pop() !== 'skipped') items.push({ kind: 'end' });
      continue;
    }
    if (FRAGMENTS.has(word)) {
      blocks.push('fragment');
      items.push({ kind: 'fragment', op: word, label: clip(line.slice(word.length)) });
      continue;
    }
    if (SECTIONS.has(word)) {
      items.push({ kind: 'else', label: clip(line.slice(word.length)) });
      continue;
    }
    // A grouping or styling the drawing does not take: read and skipped, its `end` with it.
    if (word === 'rect' || word === 'box') {
      blocks.push('skipped');
      continue;
    }
    if (word === 'link' || word === 'links' || word === 'create' || word === 'destroy') continue;
    const message = readMessage(line);
    if (message) {
      items.push({
        kind: 'message',
        from: meet(message.from),
        to: meet(message.to),
        label: clip(message.label),
        style: message.style,
        ...(message.activate ? { activate: true } : {}),
        ...(message.deactivate ? { deactivate: true } : {}),
        ...(message.both ? { both: true } : {}),
      });
      continue;
    }
    return {
      ok: false,
      error: `line "${cutText(line, 60)}" is not sequence diagram syntax this reads`,
    };
  }
  if (!started) return { ok: false, error: 'expected a sequenceDiagram header' };
  if (participants.length === 0)
    return { ok: false, error: 'the sequence diagram names no participants' };
  if (participants.length > SEQUENCE_MAX_PARTICIPANTS || items.length > SEQUENCE_MAX_ITEMS)
    return {
      ok: false,
      error: `the sequence diagram is too large: up to ${SEQUENCE_MAX_PARTICIPANTS} participants and ${SEQUENCE_MAX_ITEMS} lines`,
    };
  return {
    ok: true,
    diagram: {
      ...(title ? { title } : {}),
      ...(autonumber ? { autonumber } : {}),
      participants,
      items,
    },
  };
}

// `A->>+B: text`: the first arrow in the line splits it into sender and the rest.
function readMessage(line: string): {
  from: string;
  to: string;
  label: string;
  style: SequenceMessageKind;
  activate: boolean;
  deactivate: boolean;
  both: boolean;
} | null {
  const colon = line.indexOf(':');
  const head = colon === -1 ? line : line.slice(0, colon);
  const label = colon === -1 ? '' : line.slice(colon + 1);
  let best: { at: number; arrow: string; style: SequenceMessageKind } | null = null;
  for (const [arrow, style] of ARROWS) {
    const at = head.indexOf(arrow);
    if (at > 0 && (!best || at < best.at || (at === best.at && arrow.length > best.arrow.length)))
      best = { at, arrow, style };
  }
  if (!best) return null;
  // `A<<->>B` / `A<<-->>B`, Mermaid's two-way message: the `<<` before the arrow is its second head.
  let from = head.slice(0, best.at).trim();
  const both = from.endsWith('<<') && best.arrow.endsWith('>>');
  if (both) from = from.slice(0, -2).trim();
  let to = head.slice(best.at + best.arrow.length).trim();
  let activate = false;
  let deactivate = false;
  if (to.startsWith('+')) {
    activate = true;
    to = to.slice(1).trim();
  } else if (to.startsWith('-')) {
    deactivate = true;
    to = to.slice(1).trim();
  }
  if (!from || !to) return null;
  return { from, to, label, style: best.style, activate, deactivate, both };
}
