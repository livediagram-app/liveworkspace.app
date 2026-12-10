// What a surface keeps of the selected words that the model never sees (docs/specs/007-editor/ai-text-actions.md
// "Formatting survives"; blueprint "Behaviour and state"): a span's colour, size or highlight, a block's style. Sent
// without it, and put back on the answer: an attribute every character of the selection had goes on every answered
// span; one only some had goes back over the same words where they are in the answer. A block keeps the kept
// attributes of the block in its place (the last one's for any added).
import type { AiTextBlock, AiTextList, AiTextSpan } from '@livedocuments/api-schema';

export type Kept = Readonly<Record<string, unknown>>;
export type KeptSpan = AiTextSpan & { keep?: Kept };
export type KeptBlock = { spans: KeptSpan[]; list?: AiTextList; keep?: Kept };

/** The blocks as the wire takes them: no kept attributes. */
export function stripKeep(blocks: readonly KeptBlock[]): AiTextBlock[] {
  return blocks.map((b) => {
    const spans = b.spans.map(({ keep: _keep, ...span }) => span);
    return b.list ? { spans, list: b.list } : { spans };
  });
}

// One kept attribute as a comparable key.
const keyOf = (name: string, value: unknown) => `${name}\u0000${JSON.stringify(value)}`;
const entriesOf = (keep: Kept | undefined): [string, string, unknown][] =>
  Object.entries(keep ?? {})
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => [keyOf(k, v), k, v]);

const withEntries = (span: KeptSpan, add: readonly [string, unknown][]): KeptSpan => {
  if (add.length === 0) return span;
  const keep: Record<string, unknown> = { ...span.keep };
  for (const [k, v] of add) keep[k] = v;
  return { ...span, keep };
};

/** The block with `add` on the characters [from, to), its spans split there. */
function keepOver(block: KeptBlock, from: number, to: number, add: [string, unknown]): KeptBlock {
  const spans: KeptSpan[] = [];
  let at = 0;
  for (const span of block.spans) {
    const end = at + span.text.length;
    const a = Math.max(from, at) - at;
    const b = Math.min(to, end) - at;
    if (b <= a) spans.push(span);
    else {
      if (a > 0) spans.push({ ...span, text: span.text.slice(0, a) });
      spans.push(withEntries({ ...span, text: span.text.slice(a, b) }, [add]));
      if (b < span.text.length) spans.push({ ...span, text: span.text.slice(b) });
    }
    at = end;
  }
  return { ...block, spans };
}

/** The answer with what the selection kept put back (blueprint "Behaviour and state", "Kept attributes"). */
export function restoreKept(
  sent: readonly KeptBlock[],
  answered: readonly AiTextBlock[],
): KeptBlock[] {
  // How many characters carry each kept attribute, against all of them.
  let total = 0;
  const counts = new Map<string, { name: string; value: unknown; n: number }>();
  for (const block of sent)
    for (const span of block.spans) {
      total += span.text.length;
      for (const [key, name, value] of entriesOf(span.keep)) {
        const seen = counts.get(key) ?? { name, value, n: 0 };
        seen.n += span.text.length;
        counts.set(key, seen);
      }
    }
  const everywhere: [string, unknown][] = [];
  for (const { name, value, n } of counts.values())
    if (total > 0 && n === total) everywhere.push([name, value]);
  const uniform = new Set(everywhere.map(([k, v]) => keyOf(k, v)));

  let blocks: KeptBlock[] = answered.map((b, i) => {
    const place = sent[Math.min(i, sent.length - 1)];
    const block: KeptBlock = {
      spans: b.spans.map((s) => withEntries({ ...s }, everywhere)),
    };
    if (b.list) block.list = b.list;
    if (place?.keep) block.keep = place.keep;
    return block;
  });

  // An attribute only some words had: back over the same words, the first place not already holding it.
  for (const block of sent)
    for (const span of block.spans) {
      const needle = span.text.trim();
      if (!needle) continue;
      for (const [key, name, value] of entriesOf(span.keep)) {
        if (uniform.has(key)) continue;
        blocks = putBack(blocks, needle, key, [name, value]);
      }
    }
  return blocks;
}

function putBack(
  blocks: KeptBlock[],
  needle: string,
  key: string,
  add: [string, unknown],
): KeptBlock[] {
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]!;
    const text = block.spans.map((s) => s.text).join('');
    let from = text.indexOf(needle);
    while (from >= 0) {
      const to = from + needle.length;
      let held = false;
      let at = 0;
      for (const s of block.spans) {
        const end = at + s.text.length;
        if (end > from && at < to && entriesOf(s.keep).some(([k]) => k === key)) held = true;
        at = end;
      }
      if (!held) {
        const next = [...blocks];
        next[i] = keepOver(block, from, to, add);
        return next;
      }
      from = text.indexOf(needle, from + 1);
    }
  }
  return blocks;
}
