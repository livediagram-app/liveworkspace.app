// A tour's captions as WebVTT (liveworkspace/docs/specs/006-media/tours.md "Transcripts and captions"), apart from
// the transcripts themselves so the player, which makes its one tour's captions, loads only this and that tour's file.

import type { Cue, TranscriptFile } from './tour-cues';

/** A time as WebVTT writes it: `00:01:07.500`. */
export function vttTime(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor(ms / 60_000) % 60;
  const s = Math.floor(ms / 1000) % 60;
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms % 1000, 3)}`;
}

const vttText = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The music line a caption or transcript opens with: `[Music: "Wind Leaves" by Eugenio Mininni]`. */
export function musicLine(transcript: TranscriptFile): string {
  return transcript.music ? `[Music: ${transcript.music}]` : '[Music]';
}

/** The tour's captions as a WebVTT file: the music, then every line the video shows, while it shows. */
export function toWebVtt(transcript: TranscriptFile): string {
  const firstTitle = transcript.cues.find((c) => c.kind === 'title');
  const cues: Pick<Cue, 'start' | 'end' | 'text'>[] = [
    {
      start: 0,
      end: firstTitle ? firstTitle.start : Math.min(3, transcript.seconds),
      text: musicLine(transcript),
    },
    ...transcript.cues,
  ];
  const blocks = cues.map(
    (c, i) => `${i + 1}\n${vttTime(c.start)} --> ${vttTime(c.end)}\n${vttText(c.text)}`,
  );
  return `WEBVTT\n\n${blocks.join('\n\n')}\n`;
}
