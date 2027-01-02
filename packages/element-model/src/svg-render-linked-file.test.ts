import { describe, expect, it } from 'vitest';
import type { LinkedFile } from './linked-file';
import { linkedFileSign } from './linked-file-sign';
import { linkedPageWidth, svgLinkedFile } from './svg-render-linked-file';

const box = { id: 'e"1', x: 10, y: 20, width: 300, height: 380 };
const pdf: LinkedFile = { id: 'f', name: 'Contract.pdf', group: 'pdf', pages: 14 };
const photo: LinkedFile = { id: 'p', name: 'Roof.jpg', group: 'image', width: 4, height: 3 };
const PNG = 'data:image/png;base64,AAAA';

// The words drawn, in order, and the tags they are drawn with.
const said = (svg: string): string =>
  svg
    .replace(/<[^>]*>/g, '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&');
const tag = (svg: string, name: string): string | undefined =>
  new RegExp(`<${name}[ >][^>]*`).exec(svg)?.[0];
const sound = (svg: string): string => {
  expect(svg).not.toMatch(/NaN|undefined|Infinity|="-/);
  return said(svg);
};

describe('a linked file drawn with nothing read', () => {
  it('is the sign and the name, with a frame and its fact for a file that is no photo', () => {
    expect(sound(svgLinkedFile(box, pdf))).toBe('PDFContract.pdf14 pages');
    const quiet = svgLinkedFile(box, photo);
    expect(sound(quiet)).toBe('Roof.jpg');
    expect(tag(quiet, 'image')).toBeUndefined();
  });

  it('writes a hostile name as words', () => {
    const name = `</text><script>alert(1)</script>"&.pdf`;
    const svg = svgLinkedFile({ ...box, width: 900 }, { ...pdf, name });
    expect(svg).not.toContain('<script');
    expect(said(svg)).toContain(name);
  });

  it('cuts a long name short, and says less in a small box', () => {
    const long = { ...pdf, name: `${'Very long name '.repeat(12)}.pdf` };
    expect(sound(svgLinkedFile(box, long))).toContain('…');
    for (const size of [1, 10, 29, 40, 60, 100])
      for (const file of [pdf, photo])
        sound(svgLinkedFile({ ...box, width: size, height: size }, file));
    expect(sound(svgLinkedFile({ ...box, height: 40 }, photo))).toBe('');
  });

  it('wears the page’s ink on a dark page', () => {
    expect(svgLinkedFile(box, pdf, { surface: 'dark' })).toContain('#0f172a');
    expect(svgLinkedFile(box, pdf)).toContain('#ffffff');
  });
});

describe('a linked file with its thumbnail read', () => {
  it('stands a PDF’s page on its ground and fills the frame with anything else', () => {
    expect(tag(svgLinkedFile(box, pdf, { href: PNG }), 'image')).toContain('width="272"');
    const film: LinkedFile = { ...pdf, name: 'a.mp4', group: 'video' };
    expect(tag(svgLinkedFile(box, film, { href: PNG }), 'image')).toContain('xMidYMid slice');
    expect(linkedPageWidth(2000)).toBe(330);
    expect(linkedPageWidth(4)).toBe(1);
  });
});

it('has a sign for every kind of name', () => {
  for (const name of ['a.xlsx', 'a.json', 'a.zip', 'a.pptx', 'a.docx', 'a.mp3', 'a.skp', 'a'])
    expect(linkedFileSign(name, 'other').length).toBeGreaterThan(0);
  expect(linkedFileSign('a.xlsx', 'other')).not.toBe(linkedFileSign('a.json', 'other'));
});
