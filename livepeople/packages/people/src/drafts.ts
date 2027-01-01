// What AI may write for someone to check (livepeople/docs/specs/014-ai/ai-help.md): each draft, read out of the
// model's answer. Anything that isn't what was asked for is left out, and nothing here is saved.
import { isDay } from './dates';
import { RECORD_LIMITS } from './records';
import { isFields, type Fields } from './read';

/** The most characters of typed words sent to AI at once. */
export const DRAFT_SENT_MAX = 12_000;

type PrepareDraft = { points: string[] };
type NotesDraft = {
  headline: string;
  parts: { heading: string; text: string }[];
  themes: string[];
  actions: { text: string; due: string | null; mine: boolean }[];
};
type ReviewDraft = { strengths: string; improve: string; goals: string; summary: string };
/** The long text fields AI can write in, each told what it is for. */
export const DRAFT_FIELDS = [
  'topic',
  'performance',
  'meeting',
  'comment',
  'strengths',
  'improve',
  'goals',
  'summary',
] as const;
export type DraftField = (typeof DRAFT_FIELDS)[number];
type FieldDraft = { text: string };
/** Phases and steps for someone to check before the journey starts. */
export type JourneyDraft = {
  title: string;
  phases: { title: string; steps: { title: string; text: string }[] }[];
};
export type Drafts = {
  prepare: PrepareDraft;
  notes: NotesDraft;
  review: ReviewDraft;
  field: FieldDraft;
  journey: JourneyDraft;
};
export type DraftKind = keyof Drafts;

const text = (value: unknown, most: number): string =>
  typeof value === 'string' ? value.trim().slice(0, most) : '';
const list = (value: unknown, most: number): unknown[] =>
  Array.isArray(value) ? value.slice(0, most) : [];
const some = (values: string[]): string[] => values.filter(Boolean);

const READ: { [K in DraftKind]: (found: Record<string, unknown>) => Drafts[K] | null } = {
  prepare: ({ points }) => {
    const said = some(list(points, 6).map((p) => text(p, RECORD_LIMITS.actionText)));
    return said.length ? { points: said } : null;
  },
  notes: ({ headline, parts, themes, actions }) => {
    const draft: NotesDraft = {
      headline: text(headline, RECORD_LIMITS.title),
      parts: list(parts, 8)
        .filter(isFields)
        .map((p) => ({
          heading: text(p.heading, RECORD_LIMITS.title),
          text: text(p.text, RECORD_LIMITS.text),
        }))
        .filter((p) => p.text),
      themes: some(list(themes, 5).map((t) => text(t, 40))),
      actions: list(actions, 10)
        .filter(isFields)
        .map((a) => ({
          text: text(a.text, RECORD_LIMITS.actionText),
          due: isDay(a.due) ? a.due : null,
          mine: a.for === 'me',
        }))
        .filter((a) => a.text),
    };
    return draft.parts.length || draft.actions.length ? draft : null;
  },
  field: (found) => {
    const said = text(found.text, RECORD_LIMITS.text);
    return said ? { text: said } : null;
  },
  journey: ({ title, phases }) => {
    const draft: JourneyDraft = {
      title: text(title, 120),
      phases: list(phases, 8)
        .filter(isFields)
        .map((phase, i) => ({
          title: text(phase.title, 120) || `Phase ${i + 1}`,
          steps: list(phase.steps, 10)
            .filter(isFields)
            .map((step) => ({
              title: text(step.title, RECORD_LIMITS.title),
              text: text(step.text, 400),
            }))
            .filter((step) => step.title),
        }))
        .filter((phase) => phase.steps.length > 0),
    };
    return draft.title && draft.phases.length ? draft : null;
  },
  review: (found) => {
    const part = (key: string) => text(found[key], RECORD_LIMITS.text);
    const draft = {
      strengths: part('strengths'),
      improve: part('improve'),
      goals: part('goals'),
      summary: part('summary'),
    };
    return Object.values(draft).some(Boolean) ? draft : null;
  },
};

/** The draft in a model's answer, whatever it wrote round it. Null where there is none. */
export function readDraft<K extends DraftKind>(kind: K, answer: string): Drafts[K] | null {
  try {
    // From its first brace to its last, so what parses is always an object.
    const found = JSON.parse(
      answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1),
    ) as Fields;
    return READ[kind](found);
  } catch {
    return null;
  }
}
