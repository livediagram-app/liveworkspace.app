import { describe, expect, it } from 'vitest';
import type { FileSummary } from '@liveworkspace/files';
import { FileRefused } from '@liveworkspace/files/client';
import { failureOf, failureOfStatus } from './failure';
import type { ViewerFile } from './types';
import { cardWords, downloadWord, factsOf, lengthWords, signWord } from './words';

const fileNamed = (name: string, file: Partial<FileSummary>, more: Partial<ViewerFile> = {}) =>
  ({
    id: 'f',
    name,
    file: { size: 1024, group: 'other', ...file },
    access: 'edit',
    addedAt: Date.UTC(2026, 11, 9, 12),
    ...more,
  }) satisfies ViewerFile;

describe('what Details says', () => {
  it('says what is known and leaves out what is not', () => {
    const photo = fileNamed(
      'Roof.jpg',
      { group: 'image', size: 3.4 * 1024 * 1024, width: 4032, height: 3024 },
      { addedBy: 'Theo Marsh', folder: 'Mill Lane' },
    );
    expect(factsOf(photo, {}).map((f) => [f.label, f.value])).toEqual([
      ['Type', 'JPEG image'],
      ['Size', '3.4 MB'],
      ['Dimensions', '4032 × 3024'],
      ['Added By', 'Theo Marsh'],
      ['Added', expect.stringContaining('2026')],
      ['Folder', 'Mill Lane'],
    ]);
    expect(factsOf(fileNamed('a.zip', {}), {}).map((f) => f.label)).toEqual([
      'Type',
      'Size',
      'Added',
    ]);
  });

  it('says a length in pages, time or lines, whichever the file has', () => {
    const length = (f: ViewerFile, opened = {}) =>
      factsOf(f, opened).find((row) => row.label === 'Length')?.value;
    expect(length(fileNamed('a.pdf', { group: 'pdf', pages: 14 }))).toBe('14 pages');
    expect(length(fileNamed('a.pdf', { group: 'pdf' }), { pages: 1 })).toBe('1 page');
    expect(length(fileNamed('a.mp4', { group: 'video', durationMs: 102_000 }))).toBe('1 min 42 s');
    expect(length(fileNamed('a.json', { group: 'text' }), { lines: '38 lines' })).toBe('38 lines');
  });

  it('says a length of time as people do', () => {
    expect(lengthWords(0)).toBe('0 s');
    expect(lengthWords(9_400)).toBe('9 s');
    expect(lengthWords(120_000)).toBe('2 min');
    expect(lengthWords(3_600_000)).toBe('1 h');
    expect(lengthWords(3_725_000)).toBe('1 h 2 min');
  });
});

describe('a card’s words', () => {
  it('offers a file with no preview to download', () => {
    expect(cardWords(fileNamed('Model.skp', { size: 24 * 1024 * 1024 }), null)).toEqual({
      title: 'Model.skp',
      line: 'SKP file · 24 MB. This type has no preview, so download it to open it.',
      does: 'download',
    });
  });

  it('says what can’t be shown, and why', () => {
    const photo = fileNamed('a.jpg', { group: 'image' });
    expect(cardWords(photo, 'broken')).toEqual({
      title: 'This Image Can’t Be Shown',
      line: 'The file may be damaged. You can still export it and try another app.',
      does: 'download',
    });
    expect(cardWords(fileNamed('a.pdf', { group: 'pdf' }), 'locked').title).toBe(
      'This PDF Has a Password',
    );
    expect(cardWords(photo, 'offline').does).toBe('again');
    expect(cardWords(photo, 'gone').does).toBe('nothing');
  });

  it('calls an image’s download Export, and any other Download', () => {
    expect(downloadWord(fileNamed('a.jpg', { group: 'image' }))).toBe('Export');
    expect(downloadWord(fileNamed('a.pdf', { group: 'pdf' }))).toBe('Download');
    expect(signWord('a.jpg')).toBe('JPG');
    expect(signWord('README')).toBe('');
  });
});

describe('why a file isn’t shown', () => {
  it('tells no answer from a refusal, and both from a file that is damaged', () => {
    for (const status of [0, 408, 429, 500, 503]) expect(failureOfStatus(status)).toBe('offline');
    for (const status of [401, 403, 404, 410]) expect(failureOfStatus(status)).toBe('gone');
    expect(failureOfStatus(415)).toBe('broken');
    expect(failureOf(new FileRefused(0, 'offline'))).toBe('offline');
    expect(failureOf(new Error('no'))).toBe('broken');
  });
});
