// Posters layouts, part two (docs/specs/007-editor/pages-mode.md "Layouts"): a research
// poster and a we're hiring poster. Pure builders on the shared kit: the page's content box in,
// uncoloured elements out, a tall page stacking and a squarer or wide one setting side by side.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  column,
  fitTitle,
  hairline,
  matchedTitles,
  type Block,
} from './page-layouts-set-posters-kit';

// A research poster's section: a tinted heading bar over its body.
function sectionHead(k: Kit, x: number, y: number, w: number, label: string) {
  return k.shape('square', x, y, w, k.u * 8, {
    label,
    textBold: true,
    textSize: 'lg',
    textAlignX: 'left',
    borderRadius: 'md',
  });
}

type Section = (x: number, w: number) => Block;

// A section of running text, its body taking a share of the column's room.
const textSection =
  (k: Kit, title: string, body: string, weight = 1): Section =>
  (x, w) => ({
    h: k.u * 22,
    grow: weight,
    draw: (y, h) => [
      sectionHead(k, x, y, w, title),
      k.text(x, y + k.u * 11, w, h - k.u * 11, body),
    ],
  });

function research(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  // Three columns unless the page is clearly taller than wide.
  const cols = W >= H * 0.95 ? 3 : 2;
  const logo = u * 14;
  const titleW = W - logo - u * 6;
  const header: Block[] = [
    {
      h: u * 14,
      grow: 1,
      max: u * 26,
      draw: (y, h) => [
        ...matchedTitles(k, [
          [0, y, titleW, h / 2, 'Street trees cool'],
          [0, y + h / 2, titleW, h / 2, 'summer streets by 4°C'],
        ]),
        k.image(W - logo, y, logo, logo),
      ],
    },
    {
      h: u * 12,
      gap: u * 2,
      draw: (y) => [
        k.text(0, y, W, u * 6, 'Priya Natarajan, Owen Hughes and Mei Lin Tan', {
          textBold: true,
        }),
        k.text(0, y + u * 6, W, u * 6, 'School of Geography, University of Leeds · ICUC 2026'),
      ],
    },
  ];
  const headH = cols === 3 ? u * 28 : Math.min(u * 46, H * 0.26);
  const top = headH + u * 6;
  const gap = u * 5;
  const colW = (W - gap * (cols - 1)) / cols;
  const intro = textSection(
    k,
    'Introduction',
    'Cities run hotter than the land around them. How much do street trees cool the pavements we walk on?',
  );
  const methods = textSection(
    k,
    'Methods',
    '120 sensors on 40 streets\nA reading every 10 minutes\nJune to August 2025',
  );
  const conclusions = textSection(
    k,
    'Conclusions',
    'Each 10% of canopy cut the peak by 0.8°C. Plant the hottest streets first.',
  );
  const results: Section = (x, w) => ({
    h: u * 30,
    grow: 2,
    draw: (y, h) => [
      sectionHead(k, x, y, w, 'Results'),
      k.text(x, y + u * 11, w, u * 6, 'Peak °C by canopy cover', {
        textBold: true,
      }),
      k.shape('bar-chart', x, y + u * 18, w, h - u * 26, {
        pieSlices: [
          { label: 'Under 10%', value: 34.1 },
          { label: '10 to 25%', value: 32.6 },
          { label: '25 to 50%', value: 31.2 },
          { label: 'Over 50%', value: 30.0 },
        ],
        chartLegend: true,
        chartLegendPosition: 'bottom',
      }),
      k.text(x, y + h - u * 6, w, u * 6, 'Source: our sensors, 2025'),
    ],
  });
  const finding: Section = (x, w) => ({
    h: u * 24,
    draw: (y, h) => [
      k.shape('square', x, y, w, h, { label: '', borderRadius: 'lg' }),
      k.text(x + u * 4, y + u * 3, w - u * 8, u * 6, 'KEY FINDING', {
        textBold: true,
        letterSpacing: 0.2,
      }),
      fitTitle(k, x + u * 4, y + u * 8, w - u * 8, h * 0.4, '4.1°C cooler'),
      k.text(
        x + u * 4,
        y + u * 8 + h * 0.4,
        w - u * 8,
        Math.max(u * 5, h * 0.6 - u * 10),
        'at the 3pm peak',
      ),
    ],
  });
  // The references, and a slot for a code that links to the full paper.
  const references: Section = (x, w) => {
    const qr = u * 14;
    return {
      h: u * 26,
      draw: (y, h) => [
        sectionHead(k, x, y, w, 'References'),
        k.text(x, y + u * 11, w - qr - u * 4, h - u * 11, 'Oke (1982)\nBowler et al. (2010)'),
        k.image(x + w - qr, y + u * 11, qr, qr),
      ],
    };
  };
  const columns: Section[][] =
    cols === 3
      ? [
          [intro, methods],
          [results, finding],
          [conclusions, references],
        ]
      : [
          [intro, methods, conclusions],
          [results, finding, references],
        ];
  return [
    ...column(0, headH, header, u * 3),
    hairline(k, 0, headH + u * 1.5, W, u * 1),
    ...columns.flatMap((sections, c) => {
      const x = c * (colW + gap);
      return column(
        top,
        H - top,
        sections.map((s) => s(x, colW)),
        u * 6,
      );
    }),
  ];
}

export const buildResearch = (b: LayoutBox) => research(kit(b));
