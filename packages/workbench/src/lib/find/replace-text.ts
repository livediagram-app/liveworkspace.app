// Replacing found text (livedocuments' and liveknowledge's docs/specs/007-editor/find-and-replace.md "Replace",
// livediagram's docs/specs/007-editor/find-and-replace.md "Replace"): matches swapped for new words in a plain string
// or in formatted runs, the formatting kept, and the words around a match for a list of results. Pure, one pass each,
// shared so every editor's Replace keeps formatting the same way.

/** A match's range in a text: [start, end). */
export type TextRange = readonly [number, number];

/** Runs with each range of their joined text swapped for `by`, which takes the formatting of the run the range
 *  starts in. `ranges` are sorted, never overlapping and inside the text. One pass over the runs. The caller
 *  normalises (empty runs dropped, neighbours of one format merged). */
export function replaceInRuns<R extends { text: string }>(
  runs: readonly R[],
  ranges: readonly TextRange[],
  by: string,
): R[] {
  const out: R[] = [];
  let r = 0;
  let pos = 0;
  for (const run of runs) {
    const end = pos + run.text.length;
    let text = '';
    let at = pos;
    while (r < ranges.length && ranges[r]![0] < end) {
      const [s, e] = ranges[r]!;
      if (s >= at) {
        text += run.text.slice(at - pos, s - pos);
        // The new words land where the range starts, in this run's formatting.
        text += by;
      }
      if (e > end) {
        // The range runs on into the next runs: their text up to its end goes.
        at = end;
        break;
      }
      at = e;
      r += 1;
    }
    if (at < end) text += run.text.slice(at - pos);
    out.push({ ...run, text });
    pos = end;
  }
  return out;
}

/** A plain string with each range swapped for `by`. */
export function replaceInString(text: string, ranges: readonly TextRange[], by: string): string {
  let out = '';
  let at = 0;
  for (const [s, e] of ranges) {
    out += text.slice(at, s) + by;
    at = e;
  }
  return out + text.slice(at);
}

/** The words around a match, for a list of results: up to `radius` characters each side, cut back to a word boundary
 *  when one is within `WORD_SLACK` of the cut, line breaks and tabs shown as spaces. `cutStart` / `cutEnd` say whether
 *  text was left out there (the caller draws an ellipsis). */
export type MatchContext = {
  before: string;
  match: string;
  after: string;
  cutStart: boolean;
  cutEnd: boolean;
};

// How far a cut may move to land on a space rather than mid-word.
const WORD_SLACK = 8;

const flat = (s: string) => s.replace(/[\r\n\t]/g, ' ');

export function matchContext(
  text: string,
  start: number,
  end: number,
  radius: number,
): MatchContext {
  let from = Math.max(0, start - radius);
  let to = Math.min(text.length, end + radius);
  if (from > 0) {
    // The first space after the cut, if near: the shown text starts on a whole word.
    const space = text.slice(from, Math.min(start, from + WORD_SLACK)).search(/\s/);
    if (space >= 0) from += space + 1;
  }
  if (to < text.length) {
    const tail = text.slice(Math.max(end, to - WORD_SLACK), to);
    const space = tail.lastIndexOf(' ');
    if (space >= 0) to = Math.max(end, to - WORD_SLACK) + space;
  }
  return {
    before: flat(text.slice(from, start)),
    match: flat(text.slice(start, end)),
    after: flat(text.slice(end, to)),
    cutStart: from > 0,
    cutEnd: to < text.length,
  };
}
