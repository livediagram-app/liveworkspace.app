import { describe, expect, it } from 'vitest';
import { buildCues } from './tour-cues';
import {
  CLOSING,
  isoDuration,
  OPENING,
  tourDescription,
  toSchemaDateTime,
  tourVideoJsonLd,
  transcriptFor,
  transcriptSections,
  transcriptText,
  TRANSCRIPT_FILES,
} from './tour-transcript';
import { TOURS, type TourSite } from './tours';
import { musicLine, toWebVtt, vttTime } from './tour-vtt';

// liveworkspace/docs/specs/006-media/tours.md "Transcripts and captions" (Work Tracker 1690).
const SITES = Object.keys(TOURS) as TourSite[];

describe('the tours’ transcripts', () => {
  it('has one for every tour, read from the cut TOURS names, and none left over', () => {
    expect(Object.keys(TRANSCRIPT_FILES).sort()).toEqual(SITES.map((s) => TOURS[s].file).sort());
  });

  it.each(SITES)('%s: the same length as the cut, its words inside it', (site) => {
    const transcript = transcriptFor(site);
    expect(Math.abs(transcript.seconds - TOURS[site].seconds)).toBeLessThanOrEqual(0.3);
    for (const cue of transcript.cues) {
      expect(cue.end).toBeGreaterThan(cue.start);
      expect(cue.end).toBeLessThanOrEqual(transcript.seconds + 0.1);
      expect(cue.text.trim()).toBe(cue.text);
    }
  });

  // A chapter is where the tour shows a step's title (its name in TOURS is the page's own, "Build with AI" for "Connect
  // your AI once"): a re-render that moves a step moves the title, and this catches TOURS left behind.
  it.each(SITES)('%s: each chapter starts as the video shows its title', (site) => {
    const titles = transcriptFor(site).cues.filter((c) => c.kind === 'title');
    for (const chapter of TOURS[site].chapters) {
      const shown = titles.find(
        (t) => t.start >= chapter.at - 1.5 && t.start <= chapter.at + 1.5 && t.text.length > 0,
      );
      expect(shown, `${chapter.name} at ${chapter.at}`).toBeTruthy();
    }
  });

  it.each(SITES)(
    '%s: sections run from the opening, through every chapter, to the close',
    (site) => {
      const sections = transcriptSections(transcriptFor(site), TOURS[site].chapters);
      expect(sections[0]!.name).toBe(OPENING);
      expect(sections.at(-1)!.name).toBe(CLOSING);
      expect(sections.slice(1, -1).map((s) => s.name)).toEqual(
        TOURS[site].chapters.map((c) => c.name),
      );
      for (const s of sections) expect(s.lines.length).toBeGreaterThan(0);
    },
  );
});

describe('transcriptSections', () => {
  const transcript = {
    file: 'x.mp4',
    seconds: 30,
    cues: [
      { start: 0.5, end: 2, kind: 'intro' as const, text: 'Think it.' },
      { start: 3, end: 10, kind: 'title' as const, text: 'Spaces' },
      { start: 4, end: 9, kind: 'caption' as const, text: 'Walk right in.' },
      { start: 11, end: 20, kind: 'title' as const, text: 'Build a room' },
      { start: 12, end: 19, kind: 'caption' as const, text: 'Walk right in.' },
      { start: 21, end: 28, kind: 'outro' as const, text: 'Free.' },
    ],
  };

  it('files each line under its chapter, leaves out a title that only repeats the name, and keeps a line once', () => {
    expect(
      transcriptSections(transcript, [
        { name: 'Spaces', at: 3 },
        { name: 'Build', at: 11 },
      ]),
    ).toEqual([
      { name: OPENING, at: 0, lines: ['Think it.'] },
      { name: 'Spaces', at: 3, lines: ['Walk right in.'] },
      { name: 'Build', at: 11, lines: ['Build a room', 'Walk right in.'] },
      { name: CLOSING, at: 20, lines: ['Free.'] },
    ]);
  });
});

describe('the captions', () => {
  it('writes WebVTT times', () => {
    expect(vttTime(0)).toBe('00:00:00.000');
    expect(vttTime(67.5)).toBe('00:01:07.500');
    expect(vttTime(3723.25)).toBe('01:02:03.250');
  });

  it.each(SITES)(
    '%s: a WebVTT file with the music first, then every line the video shows',
    (site) => {
      const transcript = transcriptFor(site);
      const vtt = toWebVtt(transcript);
      expect(vtt.startsWith('WEBVTT\n\n1\n00:00:00.000 --> ')).toBe(true);
      // A cut whose music has no title (one made for it) says `[Music]`.
      expect(vtt).toContain(musicLine(transcript));
      for (const cue of transcript.cues)
        expect(vtt).toContain(`${vttTime(cue.start)} --> ${vttTime(cue.end)}`);
      expect(vtt.match(/ --> /g)).toHaveLength(transcript.cues.length + 1);
    },
  );

  it('escapes what WebVTT reads as markup', () => {
    const vtt = toWebVtt({
      file: 'x.mp4',
      seconds: 5,
      cues: [{ start: 1, end: 2, kind: 'caption', text: 'A <b> & c' }],
    });
    expect(vtt).toContain('A &lt;b&gt; &amp; c');
    expect(vtt).toContain('[Music]');
  });
});

describe('the structured data', () => {
  it('turns a day into a datetime with an offset, and refuses anything else', () => {
    expect(toSchemaDateTime('2026-12-12')).toBe('2026-12-12T00:00:00+00:00');
    for (const bad of ['2026-12-12T09:00:00Z', '12/12/2026', '2026-02-30', '2026-13-01', '']) {
      expect(() => toSchemaDateTime(bad)).toThrow('Not an ISO date');
    }
  });

  it('writes ISO lengths', () => {
    expect(isoDuration(132.9)).toBe('PT2M13S');
    expect(isoDuration(59.4)).toBe('PT0M59S');
  });

  it.each(SITES)('%s: a VideoObject with its chapters as clips and its transcript', (site) => {
    const data = tourVideoJsonLd(site, `https://www.${site}.app`);
    expect(data['@type']).toBe('VideoObject');
    expect(data.description).toBe(tourDescription(site));
    expect(data.uploadDate).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/);
    expect(Number.isNaN(Date.parse(data.uploadDate))).toBe(false);
    expect(data.uploadDate).toBe(`${TOURS[site].published}T00:00:00+00:00`);
    expect(data.thumbnailUrl).toEqual([`https://www.${site}.app/tour-poster.webp`]);
    expect(data.contentUrl).toMatch(new RegExp(`/api/media/tours/${TOURS[site].file}$`));
    expect(data.hasPart.map((c) => c.name)).toEqual(TOURS[site].chapters.map((c) => c.name));
    for (const clip of data.hasPart) expect(clip.endOffset).toBeGreaterThan(clip.startOffset);
    expect(data.transcript).toBe(transcriptText(site));
    expect(data.transcript).toContain('No voice-over');
  });
});

describe('buildCues', () => {
  it('joins a line’s samples into one cue, bridging a short gap and dropping a flicker', () => {
    const samples = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1].map((t) => ({
      t,
      lines: [
        ...(t <= 0.4 || (t >= 0.7 && t <= 1) ? [{ kind: 'caption' as const, text: 'Hello' }] : []),
        ...(t === 1.1 ? [{ kind: 'title' as const, text: 'Blip' }] : []),
      ],
    }));
    expect(buildCues(samples, 0.1)).toEqual([
      { start: 0, end: 1.1, kind: 'caption', text: 'Hello' },
    ]);
  });
});
