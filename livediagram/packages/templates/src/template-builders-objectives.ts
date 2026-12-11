// The Objectives planner template (docs/specs/008-canvas/canvas-and-palette.md
// "Templates"): a personal sheet for WRITING good objectives, not just
// listing them. The objective card and the sentence formula live in
// ./template-objective-card.
//
// Pure: takes a centre (cx, cy), returns a fresh Element[].

import {
  createCalloutCard,
  createSticky,
  createText,
  runsPlainText,
  type Element,
  type TextRun,
} from '@livediagram/document';
import { TEMPLATE_CONTENT_LAYER_ID, TEMPLATE_SCAFFOLD_LAYER_ID } from './template-layers';
import { HEAD_GAP, SUBTITLE_H, TITLE_H, heading } from './template-session-parts';
import { HEAD_H, MUTED, columnHead, initialsDisc } from './template-planner-parts';
import { objectiveCard, objectiveCardHeight, type Objective } from './template-objective-card';
import { GUIDE_H, objectiveGuide } from './template-objective-guide';
import { CANVAS_TONES } from '@liveworkspace/template-previews/template-inks';

// Alex’s plan for the second half of 2026, read left to right the way the
// thinking goes, each column numbered in its head. START WITH WHY: one focus
// statement for the half, then strengths to build on (green notes), areas to
// grow (peach notes) and the people in Alex’s corner. WRITE IT WELL: the
// sentence formula "I will ... by ... measured by ... so that ...", each part
// a chip in its own ink with what it asks for and why, a vague draft
// rewritten with it, and a SMART checklist to test every draft against. TWO
// OBJECTIVES, one per life area (Craft and Wellbeing, each in its own hue, so
// the set stays balanced), each written with the formula in the same inks as
// the guide, with two key results on progress bars, first steps as a
// checklist, the support needed, and a confidence rating that is allowed to
// be low. The guide and labels are the "Planner" scaffold; everything Alex
// wrote rides the "Objectives" content layer.

const OBJECTIVES: Objective[] = [
  {
    area: 'Craft',
    sentence: {
      do: 'ship a shared design system for checkout',
      when: '30 Nov',
      measure: 'every checkout screen using it',
      why: 'the team builds faster and customers see one Plateful',
    },
    keyResults: [
      { text: '30 checkout screens on the system', now: '18 so far', progress: 60 },
      { text: 'UI bug reports: 40 to 20 a month', now: 'now 29', progress: 55 },
    ],
    steps: [
      { text: 'Audit every checkout screen', done: true },
      { text: 'Run Friday office hours', done: false },
    ],
    support: 'Two hours a week of Sam’s time, and a standing slot at design crit.',
    confidence: 4,
  },
  {
    area: 'Wellbeing',
    sentence: {
      do: 'keep two meeting-free mornings a week',
      when: '31 Dec',
      measure: '30 of 36 mornings kept',
      why: 'deep work happens in daylight, not at 11pm',
    },
    keyResults: [
      { text: 'Focus mornings kept: 30 of 36', now: '15 so far', progress: 42 },
      { text: 'Offline by 7pm, four nights a week', now: 'averaging 3', progress: 60 },
    ],
    steps: [
      { text: 'Block Tuesday and Thursday mornings', done: true },
      { text: 'Snooze Slack until 12 on those days', done: false },
    ],
    support: 'The team holding the line when a meeting drifts into my mornings.',
    confidence: 2,
  },
];

const STRENGTHS = ['Fast, scrappy prototypes', 'Customer interviews'];
const GROWTH = ['Presenting to execs', 'Saying no to side quests'];

const WHY_HUE = '#e11d48';
// An indigo that reads on a light or a dark canvas.
const GUIDE_HUE = CANVAS_TONES.indigo;
const OBJ_HUE = '#0284c7';

export function buildObjectivesPlanner(cx: number, cy: number): Element[] {
  const gap = 32;
  const whyW = 310;
  const guideW = 420;
  const cardW = 360;
  // The row is as tall as the taller of the guide and an objective card.
  const bodyH = Math.max(objectiveCardHeight(2), GUIDE_H);
  const totalW = whyW + guideW + cardW * OBJECTIVES.length + gap * (OBJECTIVES.length + 1);
  const x0 = cx - totalW / 2;
  const blockH = TITLE_H + SUBTITLE_H + HEAD_GAP + HEAD_H + 16 + bodyH;
  const y0 = cy - blockH / 2;
  const headY = y0 + TITLE_H + SUBTITLE_H + HEAD_GAP;
  const top = headY + HEAD_H + 16;
  const whyX = x0;
  const guideX = whyX + whyW + gap;
  const objX = guideX + guideW + gap;
  const objW = cardW * OBJECTIVES.length + gap * (OBJECTIVES.length - 1);

  const scaffold: Element[] = [];
  const content: Element[] = [];

  const [title, sticker, subtitle] = heading(
    x0,
    y0,
    totalW,
    'Alex’s objectives · H2 2026',
    420,
    'emoji-sparkles',
    'Alex Rivera, senior product designer at Plateful. Start with why, write each one with the formula, test it, then check in monthly.',
  );
  content.push(title!, sticker!);
  scaffold.push(subtitle!);

  // The three columns, numbered in the order the thinking goes.
  scaffold.push(
    ...columnHead(
      whyX,
      headY,
      whyW,
      'heart',
      WHY_HUE,
      '1 · Start with why',
      'What should be true by December?',
    ),
    ...columnHead(
      guideX,
      headY,
      guideW,
      'edit',
      GUIDE_HUE,
      '2 · How to write one',
      'One sentence, four parts, then test it',
    ),
    ...columnHead(
      objX,
      headY,
      objW,
      'target',
      OBJ_HUE,
      '3 · My objectives',
      'Craft and wellbeing: one each, so the half stays balanced',
    ),
  );

  // START WITH WHY: the focus, then what to build on and what to grow.
  // Tall enough for its three lines of focus at the canvas's line height (the last was cut at 132).
  const focusH = 150;
  content.push({
    ...createCalloutCard(whyX, top),
    width: whyW,
    height: focusH,
    pageTitle: 'My focus for the half',
    label:
      'Become the designer the team trusts with its hardest problems, without the late nights.',
    iconId: 'star',
    textSize: 'sm',
    strokeColor: WHY_HUE,
  });
  const subLabel = (x: number, y: number, w: number, label: string): Element => ({
    ...createText(x, y),
    width: w,
    height: 26,
    label,
    textSize: 'sm',
    textBold: true,
    textAlignX: 'left',
  });
  const noteGap = 10;
  const noteW = (whyW - noteGap) / 2;
  // The notes grow to fill the column, so it ends level with the cards.
  const noteH = (bodyH - focusH - 2 * (24 + 32) - (24 + 34 + 88)) / 2;
  const noteRow = (y: number, notes: string[], fill: string, text: string) =>
    notes.forEach((label, i) =>
      content.push({
        ...createSticky(whyX + i * (noteW + noteGap), y),
        width: noteW,
        height: noteH,
        label,
        // Small, as every note on the sheet: a ten-letter word ("prototypes") broke mid-way at md.
        textSize: 'sm',
        fillColor: fill,
        textColor: text,
      }),
    );
  const strengthsY = top + focusH + 24;
  scaffold.push(subLabel(whyX, strengthsY, whyW, 'Strengths to build on'));
  noteRow(strengthsY + 32, STRENGTHS, '#bbf7d0', '#052e16');
  const growY = strengthsY + 32 + noteH + 24;
  scaffold.push(subLabel(whyX, growY, whyW, 'Areas to grow'));
  noteRow(growY + 32, GROWTH, '#fed7aa', '#431407');
  const peopleY = growY + 32 + noteH + 24;
  scaffold.push(subLabel(whyX, peopleY, whyW, 'People in my corner'));
  const CORNER = [
    { initials: 'JM', name: 'Jordan', role: 'manager, monthly 1:1', colour: '#0284c7' },
    { initials: 'MO', name: 'Mei', role: 'mentor, every other Friday', colour: '#c026d3' },
  ];
  CORNER.forEach((p, i) => {
    const y = peopleY + 34 + i * 44;
    const runs: TextRun[] = [
      { text: p.name, bold: true },
      { text: `  ${p.role}`, color: MUTED },
    ];
    content.push(initialsDisc(whyX, y, 34, p.initials, p.colour), {
      ...createText(whyX + 46, y),
      width: whyW - 46,
      height: 34,
      label: runsPlainText(runs),
      richText: runs,
      textSize: 'sm',
      textAlignX: 'left',
    });
  });

  // HOW TO WRITE ONE: the formula, a rewrite, and the SMART test.
  scaffold.push(...objectiveGuide(guideX, top, guideW));

  // TWO OBJECTIVES, one per life area.
  OBJECTIVES.forEach((obj, i) => {
    const card = objectiveCard(objX + i * (cardW + gap), top, cardW, bodyH, i + 1, obj);
    scaffold.push(...card.scaffold);
    content.push(...card.content);
  });

  return [
    ...scaffold.map((el) => ({ ...el, layerId: TEMPLATE_SCAFFOLD_LAYER_ID })),
    ...content.map((el) => ({ ...el, layerId: TEMPLATE_CONTENT_LAYER_ID })),
  ];
}
