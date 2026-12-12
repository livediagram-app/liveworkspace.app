import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tourPreviewUrl, tourVideoUrl } from './tour-url';
import { chapterAt, TOURS, tourLabel, tourLength, tourPreviewFile, type TourSite } from './tours';

// liveworkspace/docs/specs/006-media/tours.md.
const SITES = Object.keys(TOURS) as TourSite[];

describe('TOURS', () => {
  it('has a tour for every product site and the platform', () => {
    expect(SITES.sort()).toEqual(
      [
        'livedesign',
        'livediagram',
        'livedocuments',
        'livehuddle',
        'liveknowledge',
        'liveplanner',
        'liveworkspace',
      ].sort(),
    );
  });

  it.each(SITES)('%s: a versioned file, and chapters in order inside its length', (site) => {
    const { file, seconds, chapters } = TOURS[site];
    expect(file).toMatch(new RegExp(`^${site}-intro-\\d+\\.mp4$`));
    expect(chapters.length).toBeGreaterThan(3);
    expect(chapters[0]!.at).toBeGreaterThan(0);
    for (let i = 1; i < chapters.length; i++)
      expect(chapters[i]!.at).toBeGreaterThan(chapters[i - 1]!.at);
    expect(chapters.at(-1)!.at).toBeLessThan(seconds);
  });

  it('names each app’s muted copy beside its cut', () => {
    expect(tourPreviewFile('livediagram')).toBe('livediagram-intro-6-720p-muted.mp4');
    expect(tourPreviewUrl('liveknowledge', 'staging.liveworkspace.app')).toBe(
      'https://staging.liveworkspace.app/api/media/tours/liveknowledge-intro-2-720p-muted.mp4',
    );
  });

  it('puts every app’s muted copy with its cut, and refuses a run without one', () => {
    const script = readFileSync(
      join(import.meta.dirname, '../../../../liveworkspace/apps/media/scripts/upload-tours.sh'),
      'utf8',
    );
    expect(script).toContain('echo "$1-720p-muted.mp4"');
    expect(script).toMatch(/\[\[ -f "\$folder\/\$file" \]\] \|\| \{ echo "missing/);
  });

  it('names the same files as the upload script, so none is left out of the bucket', () => {
    const script = readFileSync(
      join(import.meta.dirname, '../../../../liveworkspace/apps/media/scripts/upload-tours.sh'),
      'utf8',
    );
    const listed = /TOURS=\(([^)]*)\)/.exec(script)![1]!.trim().split(/\s+/);
    expect(listed.map((n) => `${n}.mp4`).sort()).toEqual(SITES.map((s) => TOURS[s].file).sort());
  });
});

describe('tourLength', () => {
  it('writes minutes and two-digit seconds', () => {
    expect(tourLength(154.8)).toBe('2:35');
    expect(tourLength(90.5)).toBe('1:31');
    expect(tourLength(5)).toBe('0:05');
    expect(tourLength(-1)).toBe('0:00');
  });
});

describe('tourVideoUrl', () => {
  it('asks production from a production site and staging from a staging one', () => {
    expect(tourVideoUrl('livediagram', 'www.livediagram.app')).toMatch(
      /\/api\/media\/tours\/livediagram-intro-6\.mp4$/,
    );
    expect(tourVideoUrl('livehuddle', 'staging.livehuddle.app')).toBe(
      'https://staging.liveworkspace.app/api/media/tours/livehuddle-intro-3.mp4',
    );
  });
});

describe('tourLabel and chapterAt', () => {
  it('names the button with the app and its length', () => {
    expect(tourLabel('livedesign')).toBe('Watch the livedesign tour, 5:21');
  });

  it('finds the chapter playing, none before the first', () => {
    const { chapters } = TOURS.livediagram;
    expect(chapterAt(chapters, 0)).toBe(-1);
    expect(chapterAt(chapters, 7)).toBe(0);
    expect(chapterAt(chapters, 50)).toBe(2);
    expect(chapterAt(chapters, 999)).toBe(chapters.length - 1);
  });
});
