// Two agenda slides (docs/specs/007-editor/pages-mode.md "Slide layouts", Agenda): what the room will leave with and
// today's parts as a grid. Pure builders on the slide kit, in units of the slide's height, so a 16:9 and a 4:3 slide
// both fit. The Intro slides that opened a talk here moved to slide-layouts-intro.ts (Work Tracker 1728).
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { card, columns, numberDisc, slideHeading, slideType } from './slide-layout-kit';

/** What the room will leave with: three numbered cards side by side. */
export function objectivesSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = slideHeading(k, 'By the end of this talk', 'Three things you will be able to do.');
  const items = [
    ['Spot the problem', 'Recognise the signs early, before they cost you.'],
    ['Size the fix', 'Weigh what it takes against what it saves.'],
    ['Make the case', 'Bring the room with you, with numbers.'],
  ] as const;
  const pad = u * 5;
  const cardH = H - head.top;
  const d = u * 13;
  return [
    ...head.els,
    ...columns(W, items.length, u * 5).flatMap(({ at, size }, i) => {
      const [name, note] = items[i]!;
      return [
        card(k, at, head.top, size, cardH),
        ...numberDisc(k, at + pad, head.top + pad, d, String(i + 1)),
        // Room for the name to take two lines on a 4:3 slide's narrower cards.
        k.text(at + pad, head.top + pad + d + u * 4, size - 2 * pad, u * 12, name, {
          ...slideType(k, 4.4),
          textBold: true,
        }),
        k.text(
          at + pad,
          head.top + pad + d + u * 18,
          size - 2 * pad,
          cardH - 2 * pad - d - u * 18,
          note,
          slideType(k, 3.6),
        ),
      ];
    }),
  ];
}

/** Today's agenda as four cards, two by two: a large number, the part and its time. */
export function agendaGridSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = slideHeading(k, 'Today');
  const items = [
    ['Where we are', '10 min'],
    ['What we learned', '15 min'],
    ['What we propose', '20 min'],
    ['Questions', '10 min'],
  ] as const;
  const gap = u * 4;
  const rows = columns(H - head.top, 2, gap);
  const cols = columns(W, 2, gap);
  const pad = u * 5;
  return [
    ...head.els,
    ...items.flatMap(([name, time], i) => {
      const c = cols[i % 2]!;
      const r = rows[Math.floor(i / 2)]!;
      const y = head.top + r.at;
      const numW = u * 18;
      return [
        card(k, c.at, y, c.size, r.size),
        k.title(c.at + pad, y + (r.size - u * 16) / 2, numW, u * 16, `0${i + 1}`),
        k.text(
          c.at + pad + numW + u * 3,
          y + r.size / 2 - u * 11,
          c.size - 2 * pad - numW - u * 3,
          u * 11,
          name,
          {
            ...slideType(k, 4.2),
            textBold: true,
            textAlignY: 'bottom',
          },
        ),
        k.text(
          c.at + pad + numW + u * 3,
          y + r.size / 2 + u * 1,
          c.size - 2 * pad - numW - u * 3,
          u * 6,
          time,
          {
            ...slideType(k, 3.4),
          },
        ),
      ];
    }),
  ];
}
