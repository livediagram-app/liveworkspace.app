// The session tools a Workshop template runs on (docs/specs/008-canvas/canvas-and-palette.md "What a template shows"):
// for a Workshop template whose board does not already hold them, the timer and vote its session kit adds, each with
// the line saying when to press it. Only data: template-session-kit.ts places them. A template carries no note on its
// title (Work Tracker 1774), so this is all a template says beyond its board.
import type { TemplateKind } from './templates';

/** The session tools a Workshop template's kit adds, each with the line saying when to press it. */
export type TemplateKit = {
  minutes: number;
  timer: string;
  dots?: number;
  vote?: string;
};

const KITS: Readonly<Partial<Record<TemplateKind, TemplateKit>>> = {
  'affinity-map': {
    minutes: 10,
    timer: 'Silent sorting: move notes that belong together, no debating.',
    dots: 3,
    vote: 'Three dots each on the insights we should act on first.',
  },
  'prioritization-matrix': {
    minutes: 10,
    timer: 'Place every item; discuss only the ones you disagree on.',
  },
  'risk-matrix': { minutes: 15, timer: 'Score every risk: likelihood across, impact up.' },
  'objectives-planner': { minutes: 15, timer: 'Write each objective, then test it against SMART.' },
  'meeting-agenda': {
    minutes: 10,
    timer: 'Timebox the current item; when it rings, decide or park it.',
  },
  'raci-matrix': { minutes: 15, timer: 'Fill the grid: one letter per role, one A per task.' },
  roadmap: {
    minutes: 15,
    timer: 'Review the board lane by lane.',
    dots: 3,
    vote: 'Which Next card moves into Now?',
  },
  journey: {
    minutes: 15,
    timer: 'Fill each stage from what research says.',
    dots: 3,
    vote: 'Which pain do we fix first?',
  },
  'user-persona': { minutes: 15, timer: 'Fill each section from real quotes, not guesses.' },
  'empathy-map': {
    minutes: 10,
    timer: 'Everyone adds to all four quadrants.',
    dots: 2,
    vote: 'Which pain is worth designing for?',
  },
  'user-story-map': {
    minutes: 20,
    timer: 'Add stories under each task.',
    dots: 3,
    vote: 'What must be in the first release?',
  },
  'opportunity-solution-tree': {
    minutes: 15,
    timer: 'Add opportunities in the customer’s own words.',
    dots: 3,
    vote: 'Which opportunity do we target?',
  },
  'incident-postmortem': {
    minutes: 15,
    timer: 'Work the five whys from the trigger down.',
    dots: 3,
    vote: 'Which follow-ups would have prevented it?',
  },
  swot: {
    minutes: 10,
    timer: 'Everyone adds to all four quadrants.',
    dots: 3,
    vote: 'Which three points matter most?',
  },
  'business-model-canvas': {
    minutes: 20,
    timer: 'Fill the blocks in their numbered order.',
    dots: 3,
    vote: 'Which assumption is riskiest?',
  },
  'lean-canvas': {
    minutes: 20,
    timer: 'Fill the canvas in one sitting, in the numbered order.',
    dots: 3,
    vote: 'Which assumption is riskiest?',
  },
  'five-forces': {
    minutes: 10,
    timer: 'Everyone adds evidence to all five forces.',
    dots: 3,
    vote: 'Which force squeezes us most?',
  },
  'stakeholder-map': { minutes: 10, timer: 'Place everyone by power and interest.' },
};

/** The session tools a template's kit adds; null for a template that runs without one. */
export function templateKit(kind: TemplateKind): TemplateKit | null {
  return KITS[kind] ?? null;
}
