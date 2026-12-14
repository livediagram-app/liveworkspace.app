// The incident postmortem template (docs/specs/008-canvas/canvas-and-palette.md
// "Templates"): a blameless, SRE-style write-up of one worked incident,
// Plateful's checkout outage (template-postmortem-data.ts holds the story).
//
// It reads top to bottom in the order a postmortem is written, each section
// a full-width band, so the report opens readable on a desktop screen. A
// summary band states what happened beside a Blameless reminder and a stat
// row of the impact. The timeline runs left to right through the five phases
// (trigger, detection, response, mitigation, resolution), one timestamped
// card each in its phase's hue, red through to green, with the time-to-detect
// / mitigate / resolve spans bracketed underneath from the moment impact
// began. The five whys walk left to right from the symptom to a systemic root
// cause. Last, what we learned (contributing factors, what went well, where
// we got lucky, one note each) beside the prioritised action items that
// close the report.
//
// Layers: the "Report" scaffold is the frame a team reuses (section
// headings, phase headers, the summary and findings containers, the
// Blameless reminder); "Findings" holds everything this incident filled in.
//
// Pure: takes a centre (cx, cy), returns a fresh Element[].

import {
  createShape,
  createSticky,
  createTable,
  createText,
  type Element,
  type SessionButtonConfig,
  type TableCellStyle,
  createCalloutCard,
} from '@livediagram/document';
import { techHeader, TECH_HEADER_H } from './template-builders-technical-kit';
import {
  PM_ACTIONS,
  PM_BLAMELESS,
  PM_CAPTION,
  PM_CHIPS,
  PM_FINDINGS,
  PM_META,
  PM_PRIORITY,
  PM_STATS,
  PM_SUMMARY,
  PM_TITLE,
} from './template-postmortem-data';
import {
  CONTENT,
  HEADING_GAP,
  INK,
  MUTED,
  PAPER,
  RULE,
  SCAFFOLD,
  SECTION_H,
  chipRow,
  sectionHeading,
} from './template-report-kit';
import { postmortemTimeline } from './template-postmortem-timeline';
import { postmortemFiveWhys, WHY_H } from './template-postmortem-whys';

const WIDTH = 1560;
const SECTION_GAP = 28;
const SUMMARY_H = 156;
const PHASE_HEAD_H = 48;
const CARD_H = 84;
const SPAN_PITCH = 36;
const TIMELINE_H = SECTION_H + HEADING_GAP + PHASE_HEAD_H + CARD_H + 28 + 2 * SPAN_PITCH + 12;
const WHYS_H = SECTION_H + HEADING_GAP + WHY_H;
const FINDINGS_W = 740;

export function buildIncidentPostmortem(cx: number, cy: number): Element[] {
  const lowerH = SECTION_H + HEADING_GAP + Math.max(findingsHeight(), actionsHeight());
  const totalH = TECH_HEADER_H + 20 + SUMMARY_H + TIMELINE_H + WHYS_H + lowerH + 3 * SECTION_GAP;

  const x0 = cx - WIDTH / 2;
  const y0 = cy - totalH / 2;
  const summaryTop = y0 + TECH_HEADER_H + 20;
  const timelineTop = summaryTop + SUMMARY_H + SECTION_GAP;
  const whysTop = timelineTop + TIMELINE_H + SECTION_GAP;
  const lowerTop = whysTop + WHYS_H + SECTION_GAP;

  // The lower band: what we learned on the left, the action items on the right.
  const actionsX = x0 + FINDINGS_W + 48;
  return [
    ...techHeader(x0, y0, 1000, PM_TITLE, PM_CAPTION, {
      title: CONTENT.layerId,
      caption: SCAFFOLD.layerId,
    }),
    ...headerChips(x0 + WIDTH, y0 + 10),
    ...summaryBand(x0, summaryTop, SUMMARY_H),
    ...postmortemTimeline(x0, WIDTH, timelineTop, PHASE_HEAD_H, CARD_H, SPAN_PITCH),
    ...postmortemFiveWhys(x0, whysTop, WIDTH, WIDTH - TOOL_W - 24),
    tool(x0 + WIDTH - TOOL_W, whysTop, { tool: 'timer', minutes: 15 }),
    ...sectionHeading(
      x0,
      lowerTop,
      FINDINGS_W,
      'layers',
      'What we learned',
      'Add a note to any column before the review',
    ),
    ...findings(x0, lowerTop + SECTION_H + HEADING_GAP, FINDINGS_W, findingsHeight()),
    ...actionItems(actionsX, lowerTop, x0 + WIDTH - actionsX),
    tool(x0 + WIDTH - TOOL_W, lowerTop, { tool: 'vote', dots: 3 }),
  ];
}

// The review's two tools, each at the end of the heading of the section it
// runs: a timer for the five whys, a dot vote on the action items.
const TOOL_W = 180;
const TOOL_H = 52;
function tool(x: number, headingTop: number, session: SessionButtonConfig): Element {
  return {
    ...createShape('session-button', x, headingTop + (SECTION_H - TOOL_H) / 2),
    width: TOOL_W,
    height: TOOL_H,
    session,
    ...CONTENT,
  };
}

// Severity, status and review date, right-aligned on the title's line.
function headerChips(right: number, y: number): Element[] {
  return chipRow(right, y, [
    { w: 84, label: PM_CHIPS.severity, fill: '#ea580c', stroke: '#c2410c', ink: '#ffffff' },
    { w: 156, label: PM_CHIPS.status, fill: '#dcfce7', stroke: '#86efac', ink: '#14532d' },
    { w: 188, label: PM_CHIPS.review, fill: '#f1f5f9', stroke: '#cbd5e1', ink: '#334155' },
  ]);
}

// What happened in a paragraph, the blameless reminder, and the impact.
function summaryBand(x0: number, top: number, h: number): Element[] {
  const summaryW = 700;
  const calloutW = 380;
  const gap = 24;
  const pad = 24;
  const statsX = x0 + summaryW + gap + calloutW + gap;
  return [
    {
      ...createShape('square', x0, top),
      width: summaryW,
      height: h,
      fillColor: PAPER,
      strokeColor: RULE,
      borderRadius: 'md',
      ...SCAFFOLD,
    },
    {
      ...createText(x0 + pad, top + 12),
      width: 300,
      height: 30,
      label: 'Summary',
      textSize: 'sm',
      textBold: true,
      textColor: MUTED,
      textAlignX: 'left',
      ...SCAFFOLD,
    },
    {
      ...createText(x0 + pad, top + 44),
      width: summaryW - pad * 2,
      height: h - 44 - 48,
      label: PM_SUMMARY,
      textSize: 'sm',
      textColor: INK,
      textAlignX: 'left',
      textAlignY: 'top',
      ...CONTENT,
    },
    {
      ...createShape('square', x0 + pad, top + h - 44),
      width: summaryW - pad * 2,
      height: 1,
      fillColor: RULE,
      strokeColor: RULE,
      themeLockFill: true,
      ...SCAFFOLD,
    },
    {
      ...createText(x0 + pad, top + h - 38),
      width: summaryW - pad * 2,
      height: 28,
      label: PM_META,
      textSize: 'sm',
      textColor: MUTED,
      textAlignX: 'left',
      ...CONTENT,
    },
    {
      ...createCalloutCard(x0 + summaryW + gap, top),
      width: calloutW,
      height: h,
      pageTitle: 'Blameless',
      label: PM_BLAMELESS,
      iconId: 'shield',
      textSize: 'sm',
      fillColor: '#ecfeff',
      strokeColor: '#0e7490',
      textColor: '#083344',
      themeLockFill: true,
      ...SCAFFOLD,
    },
    {
      ...createShape('stat-row', statsX, top),
      width: x0 + WIDTH - statsX,
      height: h,
      borderRadius: 'md',
      stats: PM_STATS.map((s) => ({ ...s })),
      ...CONTENT,
    },
  ];
}

const FINDING_PAD = 16;
const FINDING_HEAD_H = 42;
// Three lines of a finding at md, so the longer ones never clip.
const NOTE_H = 88;
const NOTE_GAP = 10;

function findingsHeight(): number {
  const notes = Math.max(...PM_FINDINGS.map((c) => c.notes.length));
  return FINDING_PAD * 2 + FINDING_HEAD_H + notes * NOTE_H + (notes - 1) * NOTE_GAP;
}

const actionsHeight = () => PM_ACTIONS.length * ACTION_ROW_H;

// Contributing factors, what went well and where we got lucky: three tinted
// columns of notes in their column's hue, like a retro's.
function findings(x0: number, top: number, w: number, h: number): Element[] {
  const gap = 16;
  const colW = (w - gap * (PM_FINDINGS.length - 1)) / PM_FINDINGS.length;
  const elements: Element[] = [];
  PM_FINDINGS.forEach((col, i) => {
    const x = x0 + i * (colW + gap);
    elements.push(
      {
        ...createShape('square', x, top),
        width: colW,
        height: h,
        fillColor: col.hue.soft,
        strokeColor: col.hue.line,
        borderRadius: 'md',
        ...SCAFFOLD,
      },
      {
        ...createShape('icon', x + FINDING_PAD, top + FINDING_PAD + 2),
        width: 26,
        height: 26,
        iconId: col.icon,
        strokeColor: col.hue.deep,
        ...SCAFFOLD,
      },
      {
        ...createText(x + FINDING_PAD + 34, top + FINDING_PAD - 1),
        width: colW - FINDING_PAD * 2 - 36,
        height: 30,
        label: col.title,
        textSize: 'sm',
        textBold: true,
        textColor: col.hue.deep,
        textAlignX: 'left',
        ...SCAFFOLD,
      },
    );
    col.notes.forEach((note, j) => {
      elements.push({
        ...createSticky(
          x + FINDING_PAD,
          top + FINDING_PAD + FINDING_HEAD_H + j * (NOTE_H + NOTE_GAP),
        ),
        width: colW - FINDING_PAD * 2,
        height: NOTE_H,
        label: note,
        textSize: 'md',
        fillColor: col.sticky.fill,
        textColor: col.sticky.ink,
        ...CONTENT,
      });
    });
  });
  // Luck is not a plan: a four-leaf clover on the corner of its note.
  const size = 40;
  elements.push({
    ...createShape('sticker', x0 + w - FINDING_PAD - size + 12, top + h - FINDING_PAD - size + 12),
    width: size,
    height: size,
    stickerId: 'emoji-clover',
    rotation: 8,
    ...CONTENT,
  });
  return elements;
}

const ACTION_ROW_H = 42;
const HEAD_ROW: TableCellStyle = { bg: '#e2e8f0', textColor: INK, bold: true };
const BODY: TableCellStyle = { bg: PAPER, textColor: INK };
const TICKET: TableCellStyle = { bg: PAPER, textColor: '#0369a1', bold: true };

// The follow-ups as a table: priority chip colours, then what, who, when
// and the ticket that tracks it.
function actionItems(x0: number, top: number, w: number): Element[] {
  const cellStyles = PM_ACTIONS.map((row, r) =>
    row.map((cell, c): TableCellStyle => {
      if (r === 0)
        return { ...HEAD_ROW, ...(c === 1 || c === 2 ? { alignX: 'left' as const } : {}) };
      if (c === 0) {
        const p = PM_PRIORITY[cell]!;
        return { bg: p.bg, textColor: p.ink, bold: true, alignX: 'center' };
      }
      const align = c === 1 || c === 2 ? { alignX: 'left' as const } : {};
      return { ...(c === 4 ? TICKET : BODY), ...align };
    }),
  );
  return [
    ...sectionHeading(
      x0,
      top,
      w - TOOL_W - 24,
      'check-circle',
      'Action items',
      'P1s land before the next checkout release',
    ),
    {
      ...createTable(x0, top + SECTION_H + HEADING_GAP),
      width: w,
      height: PM_ACTIONS.length * ACTION_ROW_H,
      cells: PM_ACTIONS.map((row) => [...row]),
      cellStyles,
      headerRow: true,
      textSize: 'md',
      strokeColor: RULE,
      colWidths: [84, null, 150, 76, 108],
      ...CONTENT,
    },
  ];
}
