import { describe, expect, it } from 'vitest';
import {
  clampQuizSeconds,
  createShape,
  isQuizReady,
  quizCorrectKeys,
  quizLockAt,
  quizOptionAngle,
  quizPhase,
  quizRemainingMs,
  quizResetPatch,
  quizStartPatch,
  quizTally,
  isValidElement,
  QUIZ_DESIGN_SIZE,
  QUIZ_DISC_BOX,
  QUIZ_DISC_RADIUS,
  QUIZ_MAX_OPTIONS,
  QUIZ_OPTION_HEIGHT,
  QUIZ_OPTION_WIDTH,
  quizFanFrame,
  quizFanReach,
  quizFansOut,
  quizOptionCentres,
  type QuizFields,
} from './index';
import { contentBounds } from './svg-render';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

const base: QuizFields = {
  label: 'Q',
  quizOptions: ['A', 'B', 'C'],
  quizCorrect: 1,
  quizSeconds: 20,
};

describe('quiz (docs/specs/012-collaboration/quiz.md)', () => {
  it('is setup until two answers have text and the right one is valid', () => {
    expect(quizPhase({ ...base, quizOptions: ['A'] }, 0)).toBe('setup');
    expect(quizPhase({ ...base, quizOptions: ['A', '  '] }, 0)).toBe('setup');
    expect(quizPhase({ ...base, quizCorrect: undefined }, 0)).toBe('setup');
    expect(quizPhase({ ...base, quizCorrect: 3 }, 0)).toBe('setup');
    expect(quizPhase({ ...base, quizOptions: ['A', '', 'C'], quizCorrect: 1 }, 0)).toBe('setup');
    expect(isQuizReady(base)).toBe(true);
    expect(quizPhase(base, 0)).toBe('ready');
  });

  it('opens on start and locks when the time is up', () => {
    const started = { ...base, quizStartedAt: 1000 };
    expect(quizLockAt(started)).toBe(21_000);
    expect(quizPhase(started, 20_999)).toBe('open');
    expect(quizRemainingMs(started, 11_000)).toBe(10_000);
    expect(quizPhase(started, 21_000)).toBe('locked');
    expect(quizRemainingMs(started, 30_000)).toBe(0);
  });

  it('locks early on Lock now, and reveal wins over everything', () => {
    const early = { ...base, quizStartedAt: 1000, quizLockedAt: 5000 };
    expect(quizPhase(early, 4999)).toBe('open');
    expect(quizPhase(early, 5000)).toBe('locked');
    expect(quizPhase({ ...early, quizRevealed: true }, 0)).toBe('revealed');
  });

  it('clamps the seconds where read', () => {
    expect(clampQuizSeconds(undefined)).toBe(20);
    expect(clampQuizSeconds(1)).toBe(5);
    expect(clampQuizSeconds(10_000)).toBe(300);
    expect(clampQuizSeconds(Number.NaN)).toBe(20);
  });

  it('tallies picks by answer and names who was right, in answer order', () => {
    const q: QuizFields = {
      ...base,
      responses: [
        { participantId: 'p1', value: '1', at: 1 },
        { participantId: 'p2', value: '0', at: 2 },
        { participantId: 'p3', value: '1', at: 3 },
        // A pick against an answer since edited away counts nowhere.
        { participantId: 'p4', value: '7', at: 4 },
      ],
    };
    expect(quizTally(q)).toEqual([1, 2, 0]);
    expect(quizCorrectKeys(q)).toEqual(['p1', 'p3']);
  });

  it('start and reset both open a new round with no picks', () => {
    expect(quizStartPatch(5, 'r1')).toMatchObject({
      quizStartedAt: 5,
      quizRevealed: false,
      responses: [],
      collabRound: 'r1',
    });
    const reset = quizResetPatch('r2');
    expect(reset.quizStartedAt).toBeUndefined();
    expect(reset.collabRound).toBe('r2');
  });

  it('puts answer A at 12 o clock and spaces the rest evenly', () => {
    expect(quizOptionAngle(0, 4)).toBe(0);
    expect(quizOptionAngle(1, 4)).toBeCloseTo(Math.PI / 2);
    expect(quizOptionAngle(2, 4)).toBeCloseTo(Math.PI);
  });

  it('arrives as a ready, valid question with its aspect locked', () => {
    const el = createShape('quiz', 0, 0);
    expect(el.type === 'shape' && el.aspectLocked).toBe(true);
    expect(quizPhase(el as QuizFields, 0)).toBe('ready');
    expect(isValidElement(el)).toBe(true);
  });

  it('rejects malformed quiz fields', () => {
    const el = createShape('quiz', 0, 0);
    expect(isValidElement({ ...el, quizOptions: 'nope' })).toBe(false);
    expect(isValidElement({ ...el, quizOptions: ['x'.repeat(81)] })).toBe(false);
    expect(isValidElement({ ...el, quizOptions: Array(7).fill('a') })).toBe(false);
    expect(isValidElement({ ...el, quizStartedAt: 'soon' })).toBe(false);
    expect(isValidElement({ ...el, quizRevealed: 1 })).toBe(false);
  });
});

describe('quiz layout', () => {
  it('keeps every answer inside the square and clear of the disc', async () => {
    const {
      quizOptionCentres,
      QUIZ_DESIGN_SIZE,
      QUIZ_DISC_RADIUS,
      QUIZ_OPTION_WIDTH,
      QUIZ_OPTION_HEIGHT,
    } = await import('./quiz');
    for (let n = 2; n <= 6; n++) {
      for (const p of quizOptionCentres(n)) {
        const left = p.x - QUIZ_OPTION_WIDTH / 2;
        const top = p.y - QUIZ_OPTION_HEIGHT / 2;
        expect(left).toBeGreaterThanOrEqual(0);
        expect(top).toBeGreaterThanOrEqual(0);
        expect(left + QUIZ_OPTION_WIDTH).toBeLessThanOrEqual(QUIZ_DESIGN_SIZE);
        expect(top + QUIZ_OPTION_HEIGHT).toBeLessThanOrEqual(QUIZ_DESIGN_SIZE);
        // The nearest point of the pill's box to the centre is outside the disc.
        const c = QUIZ_DESIGN_SIZE / 2;
        const nx = Math.max(left, Math.min(c, left + QUIZ_OPTION_WIDTH));
        const ny = Math.max(top, Math.min(c, top + QUIZ_OPTION_HEIGHT));
        expect(Math.hypot(nx - c, ny - c)).toBeGreaterThan(QUIZ_DISC_RADIUS);
      }
    }
  });
});

describe('compactQuizOptions', () => {
  it('drops blank rows and keeps the right answer pointing at its row', async () => {
    const { compactQuizOptions } = await import('./quiz');
    expect(compactQuizOptions(['A', '', ' C ', 'D'], 2)).toEqual({
      options: ['A', 'C', 'D'],
      correct: 1,
    });
    expect(compactQuizOptions(['A', ''], 0)).toBeNull();
    expect(compactQuizOptions(['A', '', 'C'], 1)).toBeNull();
  });
});

describe('quiz label editing', () => {
  it('never opens the inline label editor (the Edit Quiz dialog owns the question)', async () => {
    const { opensInlineLabelEditor } = await import('./index');
    expect(opensInlineLabelEditor('quiz')).toBe(false);
    expect(opensInlineLabelEditor('square')).toBe(true);
    expect(opensInlineLabelEditor('pie-chart')).toBe(false);
  });
});

describe('quizPickerKeys', () => {
  it('groups who picked what by answer, in answer order', async () => {
    const { quizPickerKeys } = await import('./quiz');
    expect(
      quizPickerKeys({
        quizOptions: ['A', 'B'],
        responses: [
          { participantId: 'p1', value: '1', at: 1 },
          { participantId: 'p2', value: '0', at: 2 },
          { participantId: 'p3', value: '1', at: 3 },
          { participantId: 'p4', value: '9', at: 4 },
        ],
      }),
    ).toEqual([['p2'], ['p1', 'p3']]);
  });
});

// docs/specs/012-collaboration/quiz.md "Answers": an answer is never cut short, in the export either, and grows
// away from the disc.
describe('a long quiz answer', () => {
  it('exports whole, wrapped over as many lines as it needs', async () => {
    const { svgCollabFace } = await import('./svg-render-collab-faces');
    const long = 'Mercury is a very hot planet, the smallest one, and closest to the sun of all';
    expect(long.length).toBeLessThanOrEqual(80);
    const el = {
      ...createShape('quiz', 0, 0),
      quizOptions: ['Venus', long, 'Mars', 'Earth'],
      quizCorrect: 1,
      quizRevealed: true,
    };
    const svg = svgCollabFace(el, 'Which planet is closest to the sun?', '#1e3a5f')!;
    for (const word of long.split(/\s+/)) expect(svg).toContain(word.replace(/,$/, ''));
    expect(svg).not.toContain('…');
  });

  it('grows away from the disc: up above it, down below it, both ways beside it', async () => {
    const { quizOptionCentres, quizOptionTop, QUIZ_OPTION_HEIGHT } = await import('./quiz');
    const [top, side, bottom] = quizOptionCentres(4);
    const tall = QUIZ_OPTION_HEIGHT + 40;
    // The edge nearest the disc stays put.
    expect(quizOptionTop(top!, tall) + tall).toBe(top!.y + QUIZ_OPTION_HEIGHT / 2);
    expect(quizOptionTop(bottom!, tall)).toBe(bottom!.y - QUIZ_OPTION_HEIGHT / 2);
    expect(quizOptionTop(side!, tall)).toBe(side!.y - tall / 2);
  });
});

describe('the closed footprint (docs/specs/012-collaboration/quiz.md "The footprint")', () => {
  const made = createShape('quiz', 100, 200);

  it('makes a new quiz a disc-sized box that fans its answers out past it', () => {
    expect(made.quizFootprint).toBe('disc');
    expect(made.width).toBe(QUIZ_DISC_BOX);
    expect(made.height).toBe(QUIZ_DISC_BOX);
    // At the default size the fan is the design square at scale 1, on the box's centre.
    const f = quizFanFrame(made);
    expect(f.scale).toBeCloseTo(1);
    expect(f.x + f.size / 2).toBeCloseTo(made.x + made.width / 2);
    expect(f.y + f.size / 2).toBeCloseTo(made.y + made.height / 2);
    // The disc and its countdown ring fill the box.
    expect(QUIZ_DISC_RADIUS * 2 * f.scale).toBeLessThanOrEqual(made.width);
    expect(QUIZ_DISC_RADIUS * 2 * f.scale).toBeGreaterThan(made.width * 0.85);
  });

  it('keeps a quiz saved before drawing inside its own box', () => {
    const old = { x: 10, y: 20, width: 600, height: 520 };
    const f = quizFanFrame(old);
    expect(f.size).toBe(520);
    expect(f.x).toBe(50);
    expect(f.y).toBe(20);
    expect(f.scale).toBe(1);
  });

  it('fans out only from Start until Run again', () => {
    expect(quizFansOut(made)).toBe(false);
    expect(quizFansOut({ ...made, ...quizStartPatch(1, 'r') })).toBe(true);
    expect(quizFansOut({ ...made, quizStartedAt: 1, quizRevealed: true })).toBe(true);
    expect(quizFansOut({ ...made, ...quizResetPatch('r2') })).toBe(false);
    // A card that cannot run never fans.
    expect(quizFansOut({ ...made, quizOptions: ['A'], quizStartedAt: 1 })).toBe(false);
  });

  it('reaches as far as its widest answer, across and down', () => {
    const four = quizFanReach(4);
    const c = QUIZ_DESIGN_SIZE / 2;
    const centres = quizOptionCentres(4);
    expect(four.x).toBeCloseTo(Math.max(...centres.map((p) => p.x - c)) + QUIZ_OPTION_WIDTH / 2);
    expect(four.y).toBeCloseTo(Math.max(...centres.map((p) => p.y - c)) + QUIZ_OPTION_HEIGHT / 2);
    // Every fan stays inside the design square, and beyond the disc.
    for (let n = 2; n <= QUIZ_MAX_OPTIONS; n++) {
      const r = quizFanReach(n);
      expect(r.x).toBeLessThanOrEqual(c);
      expect(r.y).toBeLessThanOrEqual(c);
      expect(Math.max(r.x, r.y)).toBeGreaterThan(QUIZ_DISC_BOX / 2);
    }
  });

  it('sizes a revealed quiz export to its fan, and a closed one to its disc', () => {
    const revealed = { ...made, ...quizStartPatch(1, 'r'), quizRevealed: true };
    const f = quizFanFrame(revealed);
    expect(contentBounds([revealed])).toEqual({ x: f.x, y: f.y, w: f.size, h: f.size });
    expect(contentBounds([made])).toEqual({
      x: made.x,
      y: made.y,
      w: made.width,
      h: made.height,
    });
  });

  it('keeps the field to the one value', () => {
    expect(isValidElement(made)).toBe(true);
    expect(isValidElement({ ...made, quizFootprint: 'ring' })).toBe(false);
  });

  it('frames a board of quizzes cheaply', () => {
    const board = Array.from({ length: 400 }, (_, i) => ({
      ...made,
      x: i * 40,
      quizRevealed: i % 2 === 0,
      quizStartedAt: 1,
    }));
    expect(cpuMsOf(() => contentBounds(board))).toBeLessThan(cpuBudgetMs(20));
  });
});
