// A tour's words in the forms its page needs (liveworkspace/docs/specs/006-media/tours.md "Transcripts and captions"):
// the chapter-by-chapter transcript the page prints under the tour, the WebVTT captions the player gives the video,
// and the VideoObject structured data. All three are read from the one transcript the composition wrote
// (scripts/tour-transcript.ts), so none of them can say something the video doesn't.

import type { Cue, TranscriptFile } from './tour-cues';
import { musicLine } from './tour-vtt';
import { tourVideoUrl } from './tour-url';
import { TOURS, tourLength, type TourChapter, type TourSite } from './tours';
import livedesign from './tour-transcripts/livedesign-intro-2.json';
import livediagram from './tour-transcripts/livediagram-intro-6.json';
import livedocuments from './tour-transcripts/livedocuments-intro-3.json';
import livehuddle from './tour-transcripts/livehuddle-intro-3.json';
import liveknowledge from './tour-transcripts/liveknowledge-intro-2.json';
import liveplanner from './tour-transcripts/liveplanner-intro-2.json';
import liveworkspace from './tour-transcripts/liveworkspace-intro-3.json';

/** Every transcript there is, by the cut it was read from. */
export const TRANSCRIPT_FILES: Record<string, TranscriptFile> = Object.fromEntries(
  [
    livediagram,
    liveplanner,
    livedocuments,
    livedesign,
    livehuddle,
    liveknowledge,
    liveworkspace,
  ].map((t) => [t.file, t as TranscriptFile]),
);

/** The transcript of a site's tour: the one read from the cut TOURS names. */
export function transcriptFor(site: TourSite): TranscriptFile {
  const transcript = TRANSCRIPT_FILES[TOURS[site].file];
  if (!transcript) throw new Error(`no transcript for ${TOURS[site].file}`);
  return transcript;
}

/** One stretch of the tour as the page prints it: its name, where it starts and the words it shows. */
export type TranscriptSection = { name: string; at: number; lines: string[] };

export { musicLine, toWebVtt, vttTime } from './tour-vtt';

export const OPENING = 'Opening';
export const CLOSING = 'Closing';

const bare = (text: string) => text.replace(/[.…!]+$/, '').trim();

function addLine(section: TranscriptSection, cue: Cue) {
  // A step's title that only repeats its chapter's name adds nothing under that name.
  if (cue.kind === 'title' && bare(cue.text) === bare(section.name)) return;
  if (!section.lines.includes(cue.text)) section.lines.push(cue.text);
}

/**
 * The transcript in the tour's chapters: the opening words before the first, each chapter's title and captions, and
 * the closing cards after the last chapter's title leaves the screen.
 */
export function transcriptSections(
  transcript: TranscriptFile,
  chapters: readonly TourChapter[],
): TranscriptSection[] {
  const opening: TranscriptSection = { name: OPENING, at: 0, lines: [] };
  const sections = chapters.map((c) => ({ name: c.name, at: c.at, lines: [] as string[] }));
  const lastTitle = transcript.cues.filter((c) => c.kind === 'title').at(-1);
  const closeAt = lastTitle ? lastTitle.end : transcript.seconds;
  const closing: TranscriptSection = { name: CLOSING, at: closeAt, lines: [] };
  for (const cue of transcript.cues) {
    if (cue.start >= closeAt) addLine(closing, cue);
    else {
      let into = opening;
      for (const s of sections) if (cue.start >= s.at) into = s;
      addLine(into, cue);
    }
  }
  return [opening, ...sections, closing].filter((s) => s.lines.length > 0);
}

/** The transcript as one passage, for structured data: the music, then each section's words under its name. */
export function transcriptText(site: TourSite): string {
  const transcript = transcriptFor(site);
  const sections = transcriptSections(transcript, TOURS[site].chapters);
  return [
    `${musicLine(transcript)} No voice-over: the words below are the ones the video shows.`,
    ...sections.map((s) => `${s.name}: ${s.lines.join(' ')}`),
  ].join('\n');
}

/** A length in ISO 8601, as schema.org's duration takes it: `PT2M13S`. */
export function isoDuration(seconds: number): string {
  const whole = Math.round(seconds);
  return `PT${Math.floor(whole / 60)}M${whole % 60}S`;
}

/** What a tour is about, in a line: "A 2:13 tour of livehuddle: Spaces, Walk, … and Any device." */
export function tourDescription(site: TourSite): string {
  const names = TOURS[site].chapters.map((c) => c.name);
  const list =
    names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join('');
  return `A ${tourLength(TOURS[site].seconds)} tour of ${site}: ${list}.`;
}

/** Where a page shows a tour other than its own site's: liveworkspace.app's apps section, each app's in its section. */
export type TourPlacement = {
  /** The poster's path on the page's origin (`/tour-posters/livediagram.webp`); unset, the site's `/tour-poster.webp`. */
  poster?: string;
  /** The id of the part of the page that holds the tour, which each chapter's address points at; unset, `tour`. */
  anchor?: string;
};

/**
 * A schema.org datetime for a day (`2026-12-12`): midnight UTC with an explicit offset
 * (`2026-12-12T00:00:00+00:00`). Google rejects a bare date for `uploadDate` ("Invalid datetime value", "missing a
 * time zone"), so every structured-data datetime built from a day goes through here.
 */
export function toSchemaDateTime(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const d = m ? new Date(`${day}T00:00:00Z`) : null;
  if (!m || !d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== day) {
    throw new Error(`Not an ISO date (YYYY-MM-DD): ${day}`);
  }
  return `${day}T00:00:00+00:00`;
}

/**
 * The tour's schema.org VideoObject for a page at `pageUrl` (its canonical address): its name, line, length, poster,
 * file, chapters (as Clips) and transcript.
 */
export function tourVideoJsonLd(site: TourSite, pageUrl: string, placement: TourPlacement = {}) {
  const tour = TOURS[site];
  const origin = new URL(pageUrl).origin;
  const { poster = '/tour-poster.webp', anchor = 'tour' } = placement;
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: `${site} tour`,
    description: tourDescription(site),
    thumbnailUrl: [`${origin}${poster}`],
    uploadDate: toSchemaDateTime(tour.published),
    duration: isoDuration(tour.seconds),
    contentUrl: tourVideoUrl(site, new URL(pageUrl).host),
    inLanguage: 'en',
    transcript: transcriptText(site),
    hasPart: tour.chapters.map((c, i) => ({
      '@type': 'Clip',
      name: c.name,
      startOffset: Math.floor(c.at),
      endOffset: Math.floor(tour.chapters[i + 1]?.at ?? tour.seconds),
      url: `${pageUrl}#${anchor}`,
    })),
  };
}
