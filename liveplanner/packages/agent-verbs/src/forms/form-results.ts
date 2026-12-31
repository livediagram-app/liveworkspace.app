// A form's results by round, and its rounds started and renamed (docs/specs/030-forms/forms.md "Agents", "Survey
// rounds"): the MCP's read_form_results and change_form_rounds and the CLI's `form results` and `form round`. The figures
// and every change are the Summary's own (@liveplanner/forms summariseRound, changeWords), over the plan's cards or
// the form's sheet as they stand now.
import type { ApiClient } from '@liveworkspace/api-client';
import { CLIENT_HEADER, type FormRoundResponse, type ItemsResponse } from '@liveplanner/api-schema';
import {
  ROUND_NAME_TEXT,
  cardRoundResponses,
  changeWords,
  defaultRoundName,
  findRound,
  npsShareText,
  promptOf,
  roundNameProblem,
  sharePercent,
  sheetColumnPlan,
  sheetRoundResponses,
  summariseRound,
  topRowTexts,
  type FormDefinition,
  type QuestionSummary,
  type QuestionType,
  type RoundChange,
  type RoundPick,
  type RoundResponse,
} from '@liveplanner/forms';
import type { ItemTypeDef } from '@liveplanner/items';
import { sheetFromJson } from '@liveplanner/sheets';
import { readSheets } from '../sheets/sheet-state';
import { itemsPath, tabPath } from '../verbs/shared';
import { guarded, readingOf, type Client } from './form-calls';
import { refuse, type FormRefusal } from './form-names';

export interface ReadRound {
  number: number;
  name: string;
  startedAt?: string;
  endedAt?: string;
  responses: number;
  current?: true;
}

export interface ReadChange {
  comparable: boolean;
  // The Summary's own words, and how many answered each time (or why it cannot be compared).
  text: string;
  note?: string;
  from?: number;
  to?: number;
  by?: number;
  answers?: { before: number; now: number };
}

export interface QuestionResult {
  id: string;
  prompt: string;
  type: QuestionType;
  answered: number;
  nps?: { score: number | null; promoters: string; passives: string; detractors: string };
  average?: number | null;
  lowest?: number | null;
  highest?: number | null;
  options?: { option: string; count: number; share: string }[];
  newest?: string[];
  change?: ReadChange;
  // All rounds together: some round asked it otherwise.
  askedOtherwise?: true;
}

export type FormResults = {
  ok: true;
  projectId: string;
  tabId: string;
  heading: string;
  // Empty on a form never run in rounds.
  rounds: ReadRound[];
  // The round read, "all", or null on a form in no rounds.
  round: string | null;
  comparedWith?: string;
  responses: number;
  unplaced?: number;
  questions: QuestionResult[];
  lines: string[];
};
export type FormResultsCall = FormResults | FormRefusal;

const CURRENT = 'current';
const ALL = 'all';

// The form's responses, from where they are now: the plan's cards, or its sheet, read by the columns a response would
// find (those the builder has not remembered yet by their headings). A sheet that is gone holds none.
async function responsesOf(
  api: ApiClient,
  projectId: string,
  tabId: string,
  form: FormDefinition,
  types: readonly ItemTypeDef[],
): Promise<{ form: FormDefinition; responses: RoundResponse[] }> {
  const at = form.sheet;
  if (!at) {
    const { items } = await api.json<ItemsResponse>(itemsPath(projectId));
    return { form, responses: cardRoundResponses(form, tabId, items, types) };
  }
  const found = (await readSheets(api, projectId, at.tabId)).find((s) => s.id === at.sheetId);
  if (!found) return { form, responses: [] };
  const sheet = sheetFromJson(found);
  const { columns } = sheetColumnPlan({
    form,
    layout: sheet.layout,
    rowTexts: topRowTexts(sheet),
    columns: at.columns,
  });
  const read = { ...form, sheet: { ...at, columns } };
  return { form: read, responses: sheetRoundResponses(read, sheet) };
}

function changeOf(change: RoundChange, names: { now: string; before: string }): ReadChange {
  const words = changeWords(change, names);
  if (!change.comparable) return { comparable: false, ...words };
  const { from, to, by, answers } = change;
  return { comparable: true, ...words, from, to, by, answers };
}

const rounded = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

function resultOf(s: QuestionSummary): QuestionResult {
  const { id, type } = s.question;
  const base = { id, prompt: promptOf(s.question), type, answered: s.answered };
  switch (s.kind) {
    case 'nps': {
      const share = (g: 'promoters' | 'passives' | 'detractors') =>
        npsShareText(s.nps.groups[g], s.nps.answered);
      return {
        ...base,
        nps: {
          score: s.nps.score,
          promoters: share('promoters'),
          passives: share('passives'),
          detractors: share('detractors'),
        },
      };
    }
    case 'choices':
      return {
        ...base,
        options: s.rows.map((r) => ({
          option: r.label,
          count: r.count,
          share: `${sharePercent(r.count, s.answered)}%`,
        })),
      };
    case 'rating':
      return {
        ...base,
        average: rounded(s.average),
        options: s.counts.map((count, i) => ({
          option: String(i + 1),
          count,
          share: `${sharePercent(count, s.answered)}%`,
        })),
      };
    case 'number':
      return { ...base, average: rounded(s.average), lowest: s.min, highest: s.max };
    case 'text':
      return { ...base, newest: s.latest };
  }
}

const iso = (ms: number) => new Date(ms).toISOString();
const roundNames = (form: FormDefinition) =>
  (form.rounds ?? [{ name: defaultRoundName(1) }]).map((r) => `"${r.name}"`).join(', ');

const unknownRound = (form: FormDefinition, ref: number | string) =>
  refuse(
    'round_unknown',
    `No round ${typeof ref === 'number' ? ref : `"${ref}"`}. Rounds: ${roundNames(form)} (or ${CURRENT}, ${ALL}).`,
  );

export async function readFormResults(
  api: ApiClient,
  projectId: string,
  tabRef: string | undefined,
  round: number | string = CURRENT,
): Promise<FormResultsCall> {
  return guarded(async () => {
    const read = await readingOf(api, projectId, tabRef);
    return read.ok ? resultsFor(api, projectId, read, read.form, round) : read;
  });
}

// The results of a form as it is now (`stored`: as read, or as a start or a rename just left it).
async function resultsFor(
  api: ApiClient,
  projectId: string,
  { tab, world }: { tab: { id: string }; world: { types: readonly ItemTypeDef[] } },
  stored: FormDefinition,
  round: number | string,
  lines: string[] = [],
): Promise<FormResultsCall> {
  const count = stored.rounds?.length ?? 1;
  const ref = typeof round === 'string' ? round.trim().toLowerCase() : round;
  // A round may itself be called Current or All: its own name wins.
  const found = findRound(stored, round);
  const pick: RoundPick | null = found ?? (ref === CURRENT ? count : ref === ALL ? ALL : null);
  if (pick === null) return unknownRound(stored, round);
  const { form, responses } = await responsesOf(api, projectId, tab.id, stored, world.types);
  const summary = summariseRound(form, responses, pick);
  const { rounds } = form;
  const name = (n: number) => rounds![n - 1]!.name;
  const { before } = summary;
  return {
    ok: true,
    projectId,
    tabId: tab.id,
    heading: form.heading,
    rounds: (rounds ?? []).map((r, i) => {
      const ended = rounds![i + 1]?.startedAt;
      return {
        number: i + 1,
        name: r.name,
        ...(r.startedAt ? { startedAt: iso(r.startedAt) } : {}),
        ...(ended ? { endedAt: iso(ended) } : {}),
        responses: summary.counts[i]!,
        ...(i + 1 === count ? { current: true as const } : {}),
      };
    }),
    round: pick === ALL ? ALL : rounds ? name(pick) : null,
    ...(before !== null ? { comparedWith: name(before) } : {}),
    responses: summary.responses,
    ...(summary.unplaced ? { unplaced: summary.unplaced } : {}),
    questions: summary.questions.map((s) => {
      const change = summary.changes.get(s.question.id);
      return {
        ...resultOf(s),
        ...(change
          ? { change: changeOf(change, { now: name(pick as number), before: name(before!) }) }
          : {}),
        ...(summary.otherwise.has(s.question.id) ? { askedOtherwise: true as const } : {}),
      };
    }),
    lines,
  };
}

export type RoundAction = 'start' | 'rename';

export async function changeFormRounds(
  api: ApiClient,
  projectId: string,
  tabRef: string | undefined,
  input: { action: RoundAction; name?: string | undefined; round?: number | string | undefined },
  client: Client,
): Promise<FormResultsCall> {
  return guarded(async () => {
    const read = await readingOf(api, projectId, tabRef);
    if (!read.ok) return read;
    const { form, tab } = read;
    const { name } = input;
    const write = (method: 'POST' | 'PUT', body: object) =>
      api.json<FormRoundResponse>(`${tabPath(projectId, tab.id)}/form-rounds`, {
        method,
        headers: { [CLIENT_HEADER]: client },
        body: JSON.stringify(body),
      });
    const named = (n: number, done: FormRoundResponse) => done.form.rounds![n - 1]!.name;
    if (input.action === 'start') {
      if (!read.link?.link)
        return refuse(
          'form_not_published',
          'This form has no link yet: publish it with share_form, then start a round.',
        );
      const problem = name === undefined ? null : roundNameProblem(form, name);
      if (problem) return refuse(`round_name_${problem}`, ROUND_NAME_TEXT(problem, name!));
      const done = await write('POST', {
        after: form.rounds?.length ?? 1,
        ...(name === undefined ? {} : { name }),
      });
      return resultsFor(api, projectId, read, done.form, done.round, [
        `started "${named(done.round, done)}": responses from now on join it, at the same form link`,
      ]);
    }
    if (!form.rounds)
      return refuse('no_rounds', 'This form has not been run in rounds: start one first.');
    const number = input.round === undefined ? null : findRound(form, input.round);
    if (number === null) return unknownRound(form, input.round ?? '');
    const problem = roundNameProblem(form, name ?? '', number);
    if (problem) return refuse(`round_name_${problem}`, ROUND_NAME_TEXT(problem, name ?? ''));
    const done = await write('PUT', { round: number, name });
    return resultsFor(api, projectId, read, done.form, number, [
      `renamed "${form.rounds[number - 1]!.name}" to "${named(number, done)}"`,
    ]);
  });
}
