// Writes a tour's transcript from the composition that rendered it (liveworkspace/docs/specs/006-media/tours.md
// "Transcripts and captions"), as the last step of a new cut, so its words never drift from the video. The tours
// have music and no voice-over: what a viewer reads on screen IS the script, so the transcript is every line of the
// composition's own words layer (the opening words, each step's title and caption, the closing cards), with the
// time it shows. It loads the composition in a headless browser, draws it a tenth of a second at a time with the
// `window.render(t)` every composition has, and reads which of those lines are showing.
//
//   node packages/marketing-site/scripts/tour-transcript.ts <comp.html> <name>.mp4 [--music <MUSIC.txt>]
//
// It writes packages/marketing-site/src/lib/tour-transcripts/<name>.json. The tour's row in TOURS (tours.ts) names
// the same file; tour-transcript.test.ts holds the two in step (each chapter starts where its title shows).

import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCues, type TranscriptFile } from '../src/lib/tour-cues.ts';

const STEP = 0.1;

// The words layer every composition draws over its footage, by element: what kind of line each is.
const LAYER: Record<string, 'intro' | 'title' | 'caption' | 'outro'> = {
  word: 'intro',
  logo: 'intro',
  title: 'title',
  cap: 'caption',
  moreh: 'outro',
  tag: 'outro',
  url: 'outro',
  part: 'outro',
  url2: 'outro',
};

const [comp, file, ...rest] = process.argv.slice(2);
if (!comp || !file || !/^[a-z0-9-]+\.mp4$/.test(file)) {
  console.error('usage: tour-transcript.ts <comp.html> <name>.mp4 [--music <MUSIC.txt>]');
  process.exit(1);
}
const musicAt = rest.indexOf('--music');
const musicFile = musicAt === -1 ? undefined : rest[musicAt + 1];
// The cut's music from the finish step's MUSIC.txt: its own line (`<file>: "Title" by Artist (mixkit.co track n).`),
// else the folder's one credit (`Music: "Title" by artist (Pixabay, track n), under …`). Its title and artist only.
export function musicCredit(credits: string, file: string): string | undefined {
  const lines = credits.split('\n');
  const line =
    lines.find((l) => l.startsWith(`${file}:`)) ?? lines.find((l) => /^Music: "/.test(l));
  const credit = line && /("[^"]+")(?: by ([^(.]+?))?\s*[(.]/.exec(line);
  if (!credit) return undefined;
  return credit[2] ? `${credit[1]} by ${credit[2].trim()}` : credit[1];
}
const music = musicFile ? musicCredit(readFileSync(musicFile, 'utf8'), file) : undefined;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(pathToFileURL(comp).href);
await page.waitForFunction(() => typeof (window as { DURATION?: number }).DURATION === 'number');
const seconds = await page.evaluate(() => (window as unknown as { DURATION: number }).DURATION);

const samples: { t: number; lines: { kind: string; text: string }[] }[] = [];
for (let i = 0; i * STEP < seconds; i++) {
  const t = Math.round(i * STEP * 10) / 10;
  const lines = await page.evaluate(
    async ({ t, layer }) => {
      await (window as unknown as { render: (t: number) => Promise<void> | void }).render(t);
      // Shown: displayed and at least half opaque all the way up.
      const shown = (el: Element) => {
        let opacity = 1;
        for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
          const s = getComputedStyle(e);
          if (s.display === 'none' || s.visibility === 'hidden') return false;
          opacity *= Number(s.opacity);
        }
        return opacity > 0.5;
      };
      const out: { kind: string; text: string }[] = [];
      for (const [key, kind] of Object.entries(layer)) {
        const els =
          key === 'word' ? document.querySelectorAll('.word') : [document.getElementById(key)];
        for (const el of els) {
          const text = el?.textContent?.replace(/\s+/g, ' ').trim();
          if (el && text && shown(el)) out.push({ kind, text });
        }
      }
      return out;
    },
    { t, layer: LAYER },
  );
  samples.push({ t, lines });
}
await browser.close();

const transcript: TranscriptFile = {
  file,
  seconds: Math.round(seconds * 10) / 10,
  ...(music ? { music } : {}),
  cues: buildCues(samples, STEP),
};
const out = join(
  dirname(fileURLToPath(import.meta.url)),
  '../src/lib/tour-transcripts',
  `${basename(file, '.mp4')}.json`,
);
writeFileSync(out, `${JSON.stringify(transcript, null, 2)}\n`);
console.log(`wrote ${out}: ${transcript.cues.length} lines over ${transcript.seconds}s`);
