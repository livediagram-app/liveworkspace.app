// People and Ideas layouts, part one (docs/specs/007-editor/pages-mode.md "Layouts"): an org
// chart and a speaker line-up. Pure builders on the shared kit,
// laid out in proportions of the page's content box so each fits every size and orientation.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';
import { avatar, card, clamp, LINE, rule } from './page-layouts-set-people-parts';

const LEAD = ['Hannah Brooks', 'Head of Product'] as const;
const CREWS = [
  ['Marcus Bell', 'Design lead', ['Ines Duarte', 'Kofi Mensah', 'Ruth Adler', 'Jo Byrne']],
  ['Priya Nair', 'Engineering lead', ['Leo Novak', 'Grace Kim', 'Sam Ortiz', 'Ali Haddad']],
  ['Dan Whitfield', 'Research lead', ['Sofia Ruiz', 'Owen Hart', 'Mei Tan', 'Cara Doyle']],
] as const;

// A crew in a card: its lead's photo, name and role, then who is in it, a line each
// (two to a line in a wide card).
function crewCard(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  crew: (typeof CREWS)[number],
  d: number,
): Element[] {
  const { u } = k;
  const [name, role, people] = crew;
  const pad = u * 3.5;
  const centred = { textAlignX: 'center' } as const;
  const nameY = y + pad + d + u * 3;
  const listY = nameY + u * 16;
  const cols = w > u * 40 ? 2 : 1;
  const colW = (w - u * 4) / cols;
  const rows = Math.ceil(people.length / cols);
  // The members share the card under the role: as many rows as fit.
  const rowH = clamp((y + h - pad - listY) / rows, u * 6, u * 10);
  const shown = Math.min(people.length, cols * Math.floor((y + h - pad - listY) / rowH));
  return [
    card(k, x, y, w, h),
    avatar(k, x + (w - d) / 2, y + pad, d),
    k.text(x + u * 2, nameY, w - u * 4, u * 6, name, { textBold: true, ...centred }),
    k.text(x + u * 2, nameY + u * 6, w - u * 4, u * 6, role, centred),
    ...people
      .slice(0, shown)
      .map((person, j) =>
        k.text(
          x + u * 2 + (j % cols) * colW,
          listY + Math.floor(j / cols) * rowH,
          colW,
          rowH,
          person,
          { ...centred, textAlignY: 'middle' },
        ),
      ),
  ];
}

function orgChart(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'How the team fits together', 'Product, autumn 2026.');
  const avail = H - head.top;
  const gap = u * 4;
  const colW = (W - gap * 2) / 3;
  const cx = (i: number) => i * (colW + gap) + colW / 2;
  // The lead: a wide card, the photo beside the name.
  const leadH = clamp(avail * 0.2, u * 18, u * 26);
  const leadW = Math.min(W, k.wide ? W * 0.44 : W * 0.7);
  const leadX = (W - leadW) / 2;
  const pad = u * 3;
  const dL = leadH - pad * 2;
  const textX = leadX + pad + dL + u * 4;
  const textW = leadX + leadW - textX - pad;
  const mid = head.top + leadH / 2;
  // The lines down from the lead and across to each crew: one stroke wide, so a line, not a bar.
  const busTop = head.top + leadH;
  const busH = clamp(avail * 0.1, u * 7, u * 12);
  const t = Math.max(2, u * LINE);
  const barY = busTop + busH / 2;
  const crewTop = busTop + busH;
  // A page much taller than wide closes on the team's numbers, so the crews do not stretch.
  const statsH = H > W * 1.6 ? u * 20 : 0;
  const crewH = H - crewTop - (statsH ? statsH + gap : 0);
  const d = Math.min(colW * 0.5, crewH * 0.24, u * 24);
  return [
    ...head.els,
    card(k, leadX, head.top, leadW, leadH),
    avatar(k, leadX + pad, head.top + pad, dL),
    k.text(textX, mid - u * 7.5, textW, u * 7, LEAD[0], {
      textSize: 'lg',
      textBold: true,
      textAlignY: 'bottom',
    }),
    k.text(textX, mid + u * 0.5, textW, u * 6, LEAD[1]),
    rule(k, W / 2 - t / 2, busTop, t, busH / 2),
    rule(k, cx(0) - t / 2, barY - t / 2, cx(2) - cx(0) + t, t),
    ...CREWS.flatMap((crew, i) => [
      rule(k, cx(i) - t / 2, barY, t, busH / 2),
      ...crewCard(k, i * (colW + gap), crewTop, colW, crewH, crew, d),
    ]),
    ...(statsH
      ? [
          k.shape('stat-row', 0, H - statsH, W, statsH, {
            borderRadius: 'md',
            stats: [
              { value: '16', caption: 'People' },
              { value: '3', caption: 'Crews' },
              { value: '4', caption: 'Cities' },
            ],
          }),
        ]
      : []),
  ];
}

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

export const buildOrgChart = (b: LayoutBox) => orgChart(kit(b));
export const buildSpeakers = (b: LayoutBox) => speakers(kit(b));
