// The incident postmortem's five whys (template-builders-postmortem.ts): five
// numbered question-and-answer cards chained left to right to the systemic
// root cause. Split out of the builder so the report's root stays an
// orchestration of its sections.
//
// Pure: every call returns fresh elements.

import { createPinnedArrow, createShape, createText, type Element } from '@livediagram/document';
import { PM_ROOT_CAUSE, PM_WHYS } from './template-postmortem-data';
import {
  CONTENT,
  HEADING_GAP,
  INK,
  INK_SOFT,
  PAPER,
  RULE,
  SECTION_H,
  sectionHeading,
} from './template-report-kit';

// Five whys, each a numbered card of question and answer, chained across the
// report to the systemic root cause at its end. Returns the row; it is
// SECTION_H + HEADING_GAP + WHY_H tall. Its heading runs `headW` wide,
// leaving room at its end for the timer the whys are worked against.
export const WHY_H = 136;

export function postmortemFiveWhys(x0: number, top: number, w: number, headW: number): Element[] {
  const elements: Element[] = sectionHeading(
    x0,
    top,
    headW,
    'search',
    'Five whys',
    'Ask why until the answer is the system',
  );
  const gap = 32;
  const cardW = (w - gap * PM_WHYS.length) / (PM_WHYS.length + 1);
  const y = top + SECTION_H + HEADING_GAP;
  const pad = 14;
  const disc = 30;
  const cards: string[] = [];
  PM_WHYS.forEach((why, i) => {
    const x = x0 + i * (cardW + gap);
    const card = {
      ...createShape('square', x, y),
      width: cardW,
      height: WHY_H,
      fillColor: PAPER,
      strokeColor: RULE,
      borderRadius: 'md' as const,
      ...CONTENT,
    };
    cards.push(card.id);
    elements.push(
      card,
      {
        // The why's number: a Step number (docs/specs/009-elements/step-number.md) in the Quiet look.
        ...createShape('step', x + pad, y + pad),
        width: disc,
        height: disc,
        label: String(i + 1),
        textBold: true,
        chipLook: 'quiet',
        fillColor: PAPER,
        strokeColor: '#94a3b8',
        textColor: INK,
        themeLockFill: true,
        ...CONTENT,
      },
      {
        ...createText(x + pad + disc + 10, y + 8),
        width: cardW - pad * 2 - disc - 10,
        height: 44,
        label: why.q,
        textSize: 'sm',
        textBold: true,
        textColor: INK,
        textAlignX: 'left',
        ...CONTENT,
      },
      {
        ...createText(x + pad, y + 58),
        width: cardW - pad * 2,
        height: WHY_H - 58 - 8,
        label: why.a,
        textSize: 'sm',
        textColor: INK_SOFT,
        textAlignX: 'left',
        textAlignY: 'top',
        ...CONTENT,
      },
    );
  });

  const rootX = x0 + PM_WHYS.length * (cardW + gap);
  const root = {
    ...createShape('square', rootX, y),
    width: cardW,
    height: WHY_H,
    fillColor: '#fff1f2',
    strokeColor: '#e11d48',
    strokeWidth: 'thick' as const,
    borderRadius: 'md' as const,
    themeLockFill: true,
    ...CONTENT,
  };
  cards.push(root.id);
  elements.push(
    root,
    {
      ...createShape('icon', rootX + pad, y + pad + 2),
      width: 26,
      height: 26,
      iconId: 'target',
      strokeColor: '#be123c',
      ...CONTENT,
    },
    {
      ...createText(rootX + pad + 36, y + 10),
      width: cardW - pad * 2 - 36,
      height: 34,
      label: PM_ROOT_CAUSE.title,
      textSize: 'md',
      textBold: true,
      textColor: '#9f1239',
      textAlignX: 'left',
      ...CONTENT,
    },
    {
      ...createText(rootX + pad, y + 58),
      width: cardW - pad * 2,
      height: WHY_H - 58 - 8,
      label: PM_ROOT_CAUSE.text,
      textSize: 'sm',
      textColor: '#4c0519',
      textAlignX: 'left',
      textAlignY: 'top',
      ...CONTENT,
    },
  );
  for (let i = 0; i < cards.length - 1; i++) {
    elements.push({
      ...createPinnedArrow(cards[i]!, 'e', cards[i + 1]!, 'w'),
      strokeColor: '#94a3b8',
      strokeWidth: 2,
      ...CONTENT,
    });
  }
  return elements;
}
