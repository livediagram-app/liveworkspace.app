// Putting back what the model's answer lost (docs/specs/007-editor/ai-text-actions.md "Formatting survives";
// blueprint "Interfaces and contracts"): a link token the answer no longer holds, and a mark kind it holds none of,
// put back over the same words where those words are still in the answer (the first place not already holding it).
// Nothing is made up: words the answer does not hold get nothing back, and the caller asks again for a link still
// missing. Linear in the answer for each stretch put back.
import type { AiTextMark } from '@livedocuments/api-schema';
import { linkIdsOf, mergeSpans, type ReadBlock, type ReadSpan } from './text-markup';

/** A stretch of the sent words that carried a mark or a link. */
type Stretch = {
  text: string;
  apply: (span: ReadSpan) => ReadSpan;
  has: (span: ReadSpan) => boolean;
};

/** The block with `apply` on the characters [from, to) of its words, its spans split there. */
function patchBlock(
  block: ReadBlock,
  from: number,
  to: number,
  apply: (span: ReadSpan) => ReadSpan,
): ReadBlock {
  const spans: ReadSpan[] = [];
  let at = 0;
  for (const span of block.spans) {
    const end = at + span.text.length;
    const a = Math.max(from, at) - at;
    const b = Math.min(to, end) - at;
    if (b <= a) spans.push(span);
    else {
      if (a > 0) spans.push({ ...span, text: span.text.slice(0, a) });
      spans.push(apply({ ...span, text: span.text.slice(a, b) }));
      if (b < span.text.length) spans.push({ ...span, text: span.text.slice(b) });
    }
    at = end;
  }
  return { ...block, spans: mergeSpans(spans) };
}

/** Whether any character of [from, to) of the block already has what `has` looks for. */
function anyHas(
  block: ReadBlock,
  from: number,
  to: number,
  has: (s: ReadSpan) => boolean,
): boolean {
  let at = 0;
  for (const span of block.spans) {
    const end = at + span.text.length;
    if (end > from && at < to && has(span)) return true;
    at = end;
  }
  return false;
}

/** Puts one stretch back over its words in the answer; true when it found them. */
function putBack(blocks: ReadBlock[], stretch: Stretch): boolean {
  const needle = stretch.text.trim();
  if (!needle) return false;
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]!;
    const text = block.spans.map((s) => s.text).join('');
    let from = text.indexOf(needle);
    while (from >= 0) {
      const to = from + needle.length;
      if (!anyHas(block, from, to, stretch.has)) {
        blocks[i] = patchBlock(block, from, to, stretch.apply);
        return true;
      }
      from = text.indexOf(needle, from + 1);
    }
  }
  return false;
}

/** The sent words' stretches of one mark: neighbouring spans that carry it, as one. */
function markStretches(sent: readonly ReadBlock[], mark: AiTextMark): string[] {
  const out: string[] = [];
  for (const block of sent) {
    let run = '';
    for (const span of block.spans) {
      if (span.marks?.includes(mark)) run += span.text;
      else if (run) {
        out.push(run);
        run = '';
      }
    }
    if (run) out.push(run);
  }
  return out;
}

/**
 * The answer with what it lost put back where its words are, and the link tokens still missing. `linkTexts` are the
 * sent words of each link token (token N at N - 1).
 */
export function restoreLost(
  sent: readonly ReadBlock[],
  answered: readonly ReadBlock[],
  linkTexts: readonly string[],
): { blocks: ReadBlock[]; missingLinks: number[] } {
  const blocks = answered.map((b) => ({ ...b, spans: [...b.spans] }));
  const seen = linkIdsOf(blocks);
  const missingLinks: number[] = [];
  linkTexts.forEach((text, index) => {
    const id = index + 1;
    if (seen.has(id)) return;
    const found = putBack(blocks, {
      text,
      has: (s) => s.linkId !== undefined,
      apply: (s) => ({ ...s, linkId: id }),
    });
    if (!found) missingLinks.push(id);
  });
  const answeredMarks = new Set<AiTextMark>();
  for (const b of blocks)
    for (const s of b.spans) for (const m of s.marks ?? []) answeredMarks.add(m);
  const sentMarks = new Set<AiTextMark>();
  for (const b of sent) for (const s of b.spans) for (const m of s.marks ?? []) sentMarks.add(m);
  for (const mark of sentMarks) {
    if (answeredMarks.has(mark)) continue;
    for (const text of markStretches(sent, mark))
      putBack(blocks, {
        text,
        has: (s) => s.marks?.includes(mark) === true,
        apply: (s) => ({ ...s, marks: [...(s.marks ?? []), mark].sort(byOrder) }),
      });
  }
  return { blocks, missingLinks };
}

const ORDER: readonly AiTextMark[] = ['bold', 'italic', 'underline', 'strike', 'code'];
const byOrder = (a: AiTextMark, b: AiTextMark) => ORDER.indexOf(a) - ORDER.indexOf(b);
