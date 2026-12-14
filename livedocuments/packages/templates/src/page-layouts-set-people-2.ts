// People and Ideas layouts, part one (docs/specs/007-editor/pages-mode.md "Layouts"): a speaker
// line-up. Pure builders on the shared kit,
// laid out in proportions of the page's content box so each fits every size and orientation.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';

const SPEAKERS = [
  ['10:00', 'Nadia Hussain', 'Design director', 'Small teams, big systems'],
  ['11:30', 'Tom Okoro', 'Accessibility lead', 'Designing for one hand'],
  ['14:00', 'Clara Lindqvist', 'Illustrator and author', 'Drawing what data feels like'],
  ['15:30', 'Ravi Menon', 'Head of research', 'What users never say out loud'],
] as const;

function speakers(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Meet the speakers', 'Design Week 2026 · 14 November, Leeds');
  const ctaH = u * 16;
  const gap = u * 5;
  const cols = k.wide ? 4 : 2;
  const rows = SPEAKERS.length / cols;
  const cellW = (W - gap * (cols - 1)) / cols;
  const cellH = (H - ctaH - gap - head.top - gap * (rows - 1)) / rows;
  // A cell much wider than tall sets the photo beside the words, else above them.
  const side = cellW > cellH * 1.4;
  const wordsH = u * 27;
  const badgeW = u * 15;
  const badgeH = u * 7;
  return [
    ...head.els,
    ...SPEAKERS.flatMap(([time, name, role, talk], i) => {
      const x = (i % cols) * (cellW + gap);
      const y = head.top + Math.floor(i / cols) * (cellH + gap);
      const imgW = side ? Math.min(cellH, cellW * 0.45) : cellW;
      const imgH = side ? cellH : cellH - wordsH;
      const tx = side ? x + imgW + u * 4 : x;
      const tw = side ? cellW - imgW - u * 4 : cellW;
      const ty = side ? y + (cellH - wordsH) / 2 : y + imgH + u * 3;
      return [
        k.image(x, y, imgW, imgH),
        k.shape('stadium', x + u * 2, y + u * 2, badgeW, badgeH, {
          label: time,
          textBold: true,
        }),
        k.text(tx, ty, tw, u * 7, name, { textSize: tw > u * 30 ? 'lg' : 'md', textBold: true }),
        k.text(tx, ty + u * 7, tw, u * 6, role),
        k.text(tx, ty + u * 14, tw, u * 11, `“${talk}”`, { textItalic: true }),
      ];
    }),
    k.shape('banner', 0, H - ctaH, W, ctaH, {
      label: 'Book your seat',
      pageSubtitle: 'Tickets from £25 · designweek.example',
    }),
  ];
}

export const buildSpeakers = (b: LayoutBox) => speakers(kit(b));
