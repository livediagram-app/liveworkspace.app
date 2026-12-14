// A tour's transcript as the composition shows it (liveworkspace/docs/specs/006-media/tours.md "Transcripts and
// captions"): the lines of its words layer, each with when it shows. Plain data and one pure step, with no imports,
// so the script that reads a composition (scripts/tour-transcript.ts) runs it under Node as it is.

/** What a line is in the tour: its opening words, a step's title, that step's caption, or the closing cards. */
export type CueKind = 'intro' | 'title' | 'caption' | 'outro';

export type Cue = { start: number; end: number; kind: CueKind; text: string };

/** One tour's transcript file (`tour-transcripts/<name>.json`). */
export type TranscriptFile = {
  /** The cut it was read from, as TOURS names it. */
  file: string;
  /** The composition's length in seconds. */
  seconds: number;
  /** The music's credit, when the finish step's MUSIC.txt names it: "Wind Leaves" by Eugenio Mininni. */
  music?: string;
  cues: Cue[];
};

/** What one look at the composition showed: the time and each line of the words layer that was showing. */
export type Sample = { t: number; lines: { kind: string; text: string }[] };

// A line that drops out for less than this (a caption swapping, a title settling into its corner) is one line.
const GAP_S = 0.5;
// A line on screen for less than this is a transition's in-between, not something to read.
const MIN_S = 0.3;

const ORDER: CueKind[] = ['intro', 'title', 'caption', 'outro'];
const round = (n: number) => Math.round(n * 10) / 10;

/** Turns looks at the composition, `step` seconds apart, into its cues: one per line per stretch it shows. */
export function buildCues(samples: readonly Sample[], step: number): Cue[] {
  const open = new Map<string, Cue>();
  const done: Cue[] = [];
  for (const { t, lines } of samples) {
    for (const line of lines) {
      if (!ORDER.includes(line.kind as CueKind)) continue;
      const key = `${line.kind}\u0000${line.text}`;
      const cue = open.get(key);
      if (cue && t - cue.end < GAP_S) cue.end = t + step;
      else {
        if (cue) done.push(cue);
        open.set(key, { start: t, end: t + step, kind: line.kind as CueKind, text: line.text });
      }
    }
  }
  done.push(...open.values());
  return done
    .filter((c) => c.end - c.start >= MIN_S)
    .map((c) => ({ ...c, start: round(c.start), end: round(c.end) }))
    .sort((a, b) => a.start - b.start || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}
