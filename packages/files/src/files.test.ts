import { FILE_MAX_BYTES } from '@liveworkspace/subscription';
import { cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import {
  cleanFileName,
  contentDisposition,
  extensionOf,
  FILE_BYTES_MAX,
  FILE_NAME_MAX,
  fileClock,
  fileGlyph,
  fileOf,
  filePagePath,
  fileSharePath,
  fileSize,
  fileTypeLine,
  fileWord,
  isInlineType,
  numberedName,
  readFileMeta,
  renamedFile,
  sniffFile,
  stemOf,
} from './index';

const text = (value: string) => new TextEncoder().encode(value);
const sniff = (bytes: Uint8Array | string, name = 'x.bin') => {
  const b = typeof bytes === 'string' ? text(bytes) : bytes;
  return sniffFile(b, b.length, name);
};

describe('a name', () => {
  it('is cleaned of what could mislead or break out of it', () => {
    expect(cleanFileName('  Site   Plan.pdf ')).toBe('Site Plan.pdf');
    expect(cleanFileName('../../etc/passwd')).toBe('.. .. etc passwd');
    expect(cleanFileName('C:\\Users\\me\\a.txt')).toBe('C: Users me a.txt');
    expect(cleanFileName('inv\u202egpj.exe')).toBe('inv gpj.exe');
    expect(cleanFileName('a\u0000b\r\nc\u200b.txt')).toBe('a b c.txt');
    expect(cleanFileName('a\ud800.txt')).toBe('a.txt');
    for (const nothing of ['', ' ', '.', '..', '\u200b', null, 7])
      expect(cleanFileName(nothing)).toBe('File');
  });
  it('is cut to its length, its extension kept', () => {
    const name = cleanFileName(`${'é'.repeat(500)}.jpeg`);
    expect(name).toHaveLength(FILE_NAME_MAX);
    expect(name.endsWith('.jpeg')).toBe(true);
  });
  it('costs little however long', () => {
    const long = ' .'.repeat(2_000_000);
    expect(cpuMsOf(() => cleanFileName(long))).toBeLessThan(200);
  });
  it('has an extension only where it has one', () => {
    expect(['a.PDF', '.env', 'a.', 'a', 'v1. Final draft', 'a.tar.gz'].map(extensionOf)).toEqual([
      'PDF',
      '',
      '',
      '',
      '',
      'gz',
    ]);
    expect(stemOf('a.tar.gz')).toBe('a.tar');
  });
  it('is numbered before its extension', () => {
    expect([0, 1, 2].map((n) => numberedName('Report.pdf', n))).toEqual([
      'Report.pdf',
      'Report (1).pdf',
      'Report (2).pdf',
    ]);
    expect(numberedName('README', 1)).toBe('README (1)');
    const long = numberedName(`${'a'.repeat(195)}.pdf`, 12);
    expect(long).toHaveLength(FILE_NAME_MAX);
    expect(long.endsWith(' (12).pdf')).toBe(true);
  });
  it('keeps its extension renamed', () => {
    expect(renamedFile('Plan', 'old.pdf')).toBe('Plan.pdf');
    expect(renamedFile('Plan.PDF', 'old.pdf')).toBe('Plan.pdf');
    expect(renamedFile('Plan.exe', 'old.pdf')).toBe('Plan.exe.pdf');
    expect(renamedFile('Plan.exe', 'old')).toBe('Plan.exe');
  });
  it('is safe in a header', () => {
    const said = contentDisposition('attachment', 'a";b%\r\nX: y é(1)\'*.png');
    expect(said).toBe(
      "attachment; filename=\"a__b_ X: y _(1)'*.png\"; filename*=UTF-8''a%22%3Bb%25%20X%3A%20y%20%C3%A9%281%29%27%2A.png",
    );
  });
});

describe('what a file is', () => {
  it('is its first bytes, whatever it is called', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const box = (brand: string) => new Uint8Array([0, 0, 0, 24, ...text(`ftyp${brand}`)]);
    expect(sniff(png, 'a.html')).toEqual({ contentType: 'image/png', group: 'image' });
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).contentType).toBe('image/jpeg');
    expect(sniff('GIF89a').contentType).toBe('image/gif');
    expect(sniff('RIFFxxxxWEBP').contentType).toBe('image/webp');
    expect(sniff('RIFFxxxxWAVE').contentType).toBe('audio/wav');
    expect(sniff('%PDF-1.4')).toEqual({ contentType: 'application/pdf', group: 'pdf' });
    expect(sniff('ID3').group).toBe('audio');
    expect(sniff('OggS').contentType).toBe('audio/ogg');
    expect(sniff('fLaC').contentType).toBe('audio/flac');
    expect(sniff(new Uint8Array([0xff, 0xfb, 0x90])).contentType).toBe('audio/mpeg');
    expect(sniff(new Uint8Array([0xff, 0xf1, 0x50])).contentType).toBe('audio/aac');
    expect(sniff(box('isom')).contentType).toBe('video/mp4');
    expect(sniff(box('qt  ')).contentType).toBe('video/quicktime');
    expect(sniff(box('M4A ')).contentType).toBe('audio/mp4');
    expect(sniff(box('avif')).contentType).toBe('image/avif');
    expect(sniff(box('heic')).group).toBe('other');
    const ebml = [0x1a, 0x45, 0xdf, 0xa3];
    expect(sniff(new Uint8Array([...ebml, ...text('..webm')])).contentType).toBe('video/webm');
    expect(sniff(new Uint8Array([...ebml, ...text('matroska')])).group).toBe('other');
  });
  it('is never shown by the browser for a page, a drawing or a program', () => {
    for (const [bytes, name] of [
      ['<!doctype html><script>', 'photo.png'],
      ['<svg onload="alert(1)">', 'a.svg'],
      ['<?xml version="1.0"?>', 'a.xml'],
      ['\ufeff<html>', 'a.jpg'],
      ['MZ\u0000\u0001', 'setup.exe'],
      ['', 'a.png'],
    ] as const)
      expect(isInlineType(sniff(bytes, name).contentType), name).toBe(false);
  });
  it('is text only when it reads as text and its name says so', () => {
    expect(sniff('{"a":1}', 'a.json').group).toBe('text');
    expect(sniff('', 'notes.txt').group).toBe('text');
    expect(sniff('\u0000\u0001', 'notes.txt').group).toBe('other');
    expect(sniff(new Uint8Array([0xc3, 0x28]), 'notes.txt').group).toBe('other');
    expect(sniff(new Uint8Array([0xff, 0xfe, 0x41, 0]), 'notes.txt').group).toBe('text');
    expect(sniff('hello', 'thing.skp').group).toBe('other');
    // Cut inside a character: the rest of it is further on.
    expect(sniffFile(new Uint8Array([0x61, 0xc3]), 9_000, 'a.txt').group).toBe('text');
  });
});

describe('the words of a file', () => {
  it.each([
    ['Contract.pdf', 'pdf', 'PDF', 'PDF'],
    ['Roof.jpg', 'image', 'Image', 'JPEG image'],
    ['Call.m4a', 'audio', 'Audio', 'M4A audio'],
    ['Costs.xlsx', 'other', 'Spreadsheet', 'Spreadsheet'],
    ['rows.csv', 'text', 'Spreadsheet', 'Spreadsheet'],
    ['a.json', 'text', 'Code', 'Code'],
    ['a.txt', 'text', 'Text', 'Text'],
    ['a.docx', 'other', 'Word document', 'Word document'],
    ['a.pptx', 'other', 'Slides', 'Slides'],
    ['a.zip', 'other', 'Archive', 'Archive'],
    ['a.heic', 'other', 'Image', 'HEIC image'],
    ['a.mkv', 'other', 'Video', 'MKV video'],
    ['a.wma', 'other', 'Audio', 'WMA audio'],
    ['a.pdf', 'other', 'PDF', 'PDF'],
    ['a.ts', 'other', 'Code', 'Code'],
    ['Model.skp', 'other', 'SKP file', 'SKP file'],
    ['README', 'other', 'File', 'File'],
  ] as const)('%s', (name, group, word, line) => {
    expect([fileWord(name, group), fileTypeLine(name, group)]).toEqual([word, line]);
    expect(fileGlyph(name, group)).toBeTruthy();
  });
  it('say its size and its length', () => {
    expect(
      [0, 1, 900, 88_000, 2_936_013, 39_845_888, FILE_BYTES_MAX, 5 * 1024 ** 3].map(fileSize),
    ).toEqual(['0 bytes', '1 byte', '900 bytes', '86 KB', '2.8 MB', '38 MB', '50 MB', '5 GB']);
    expect([0, 102_000, 3_723_000].map(fileClock)).toEqual(['0:00', '1:42', '1:02:03']);
  });
});

describe('the wire', () => {
  it('holds one cap with the tiers', () => {
    expect(FILE_BYTES_MAX).toBe(FILE_MAX_BYTES);
  });
  it('reads only numbers that can be', () => {
    expect(readFileMeta({ width: 10, height: 5, pages: 2.4, durationMs: 9 })).toEqual({
      width: 10,
      height: 5,
      pages: 2,
      durationMs: 9,
    });
    for (const bad of [
      null,
      'x',
      { width: 10 },
      { width: -1, height: 2 },
      { pages: Infinity },
      { pages: '3' },
    ])
      expect(readFileMeta(bad)).toEqual({});
  });
  it('tells a file from any other item, whatever its summary holds', () => {
    expect(fileOf({ kind: 'canvas', summary: {} })).toBeNull();
    expect(fileOf({ kind: 'file', summary: {} })).toEqual({ size: 0, group: 'other' });
    expect(
      fileOf({ kind: 'file', summary: { file: { size: 3, group: 'pdf', pages: 2, thumb: 9 } } }),
    ).toEqual({ size: 3, group: 'pdf', pages: 2, thumb: 9 });
  });
  it('gives each file an address', () => {
    expect([filePagePath('a/b'), fileSharePath('C?')]).toEqual(['/file/a%2Fb', '/file/share/C%3F']);
  });
});
