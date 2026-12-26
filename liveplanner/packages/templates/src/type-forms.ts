// For You forms (docs/specs/030-forms/forms.md "Starting a form", blueprint §8b): a form for each card type the plan
// already has, its questions mapped to the type's fields and its responses landing on the board that takes it. Which
// types Start Planning suggests (the most used first, none that already has a form, at most TYPE_FORMS_MAX), and the
// form one makes. Pure: StartPlanning draws the suggestions and useTypeFormActions commits the form.
import type { Tab } from '@liveplanner/project';
import {
  FORM_VERSION,
  columnForType,
  newFormPartId,
  readForm,
  typeQuestionFields,
  questionFromField,
  withTypeQuestions,
  type FormDefinition,
  type QuestionType,
} from '@liveplanner/forms';
import { boardTakesType, type ItemTypeDef, type PlanBoardSetup } from '@liveplanner/items';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { boardsOf } from './form-start';

// The most For You forms Start Planning offers: a plan with many card types never floods Forms.
export const TYPE_FORMS_MAX = 3;

// A form's name for a type whose responses have a better name than "<Type> Form", by type id or, for a template's
// copy (`sb-bug`, `hp-candidate`) or a type made by hand, by its name.
const TYPE_FORM_NAMES: Readonly<Record<string, string>> = {
  bug: 'Bug Report Form',
  candidate: 'Job Application Form',
  feature: 'Feature Request Form',
  ticket: 'Support Request Form',
};

// The longest form name (a tab's name).
const NAME_MAX = 80;

export type SuggestedTypeForm = {
  id: string;
  typeId: string;
  name: string;
  line: string;
  // The type's colour, for its chip and the picture's cover.
  color: string;
  typeLabel: string;
  // What it asks, in order: its count and picture.
  questions: QuestionType[];
};

// What a form for `type` is called: its ready-made name, else "<Type> Form".
export function typeFormName(type: Pick<ItemTypeDef, 'id' | 'label'>): string {
  const label = type.label.trim();
  const named = Object.hasOwn(TYPE_FORM_NAMES, type.id)
    ? TYPE_FORM_NAMES[type.id]
    : Object.hasOwn(TYPE_FORM_NAMES, label.toLowerCase())
      ? TYPE_FORM_NAMES[label.toLowerCase()]
      : undefined;
  return cutText(named ?? `${label || 'Card'} Form`, NAME_MAX);
}

type PlacedBoard = { tab: Tab; setup: PlanBoardSetup };

// Every live board of the plan with its tab, in tab order.
function placedBoards(tabs: readonly Tab[]): PlacedBoard[] {
  return tabs.flatMap((tab) => boardsOf(tab).map((b) => ({ tab, setup: b.setup })));
}

// The first board that takes `type` and has a column it uses, with that column.
function homeOf(
  boards: readonly PlacedBoard[],
  types: readonly ItemTypeDef[],
  type: ItemTypeDef,
): { board: PlacedBoard; status: string } | null {
  for (const board of boards) {
    if (!boardTakesType(board.setup, types, type.id)) continue;
    const status = columnForType(board.setup.columns, type, undefined);
    // One of the board's own columns (none when the type uses none of them).
    if (status) return { board, status };
  }
  return null;
}

// The card types some Form tab of the plan already sends its responses to: its card type, and its rules' types.
function typesWithForms(tabs: readonly Tab[]): Set<string> {
  const out = new Set<string>();
  for (const tab of tabs) {
    if (tab.kind !== 'form') continue;
    const dest = readForm(tab.form)?.destination;
    if (!dest) continue;
    out.add(dest.typeId);
    for (const rule of dest.typeRules ?? []) out.add(rule.typeId);
  }
  return out;
}

// The questions a form for `type` asks, by type, as typeQuestionFields makes them.
export function typeFormQuestions(type: ItemTypeDef): QuestionType[] {
  return typeQuestionFields(type).map((f, i) => questionFromField(f, type, `q-${i}`).type);
}

// For You forms: each card type a board of the plan names, or that its cards are made as, on a board that takes it;
// less those a form already serves; the most cards first (ties in board order); at most TYPE_FORMS_MAX. None without
// boards.
export function suggestedTypeForms({
  tabs,
  types,
  cardCounts,
}: {
  tabs: readonly Tab[];
  types: readonly ItemTypeDef[];
  // Cards of the plan by type id (archived ones too: they still say what the plan is made of).
  cardCounts: ReadonlyMap<string, number>;
}): SuggestedTypeForm[] {
  const boards = placedBoards(tabs);
  if (boards.length === 0) return [];
  const formed = typesWithForms(tabs);
  const seen = new Set<string>();
  const found: { type: ItemTypeDef; board: PlacedBoard; order: number }[] = [];
  for (const board of boards) {
    // The types a board names, and every type with cards it takes (a board taking every type names none).
    const named = board.setup.addTypes ?? [];
    for (const type of types) {
      if (seen.has(type.id) || formed.has(type.id)) continue;
      const wanted = named.includes(type.id) || (cardCounts.get(type.id) ?? 0) > 0;
      if (!wanted || !boardTakesType(board.setup, types, type.id)) continue;
      const home = homeOf(boards, types, type);
      if (!home) continue;
      seen.add(type.id);
      found.push({ type, board: home.board, order: found.length });
    }
  }
  return found
    .sort(
      (a, b) =>
        (cardCounts.get(b.type.id) ?? 0) - (cardCounts.get(a.type.id) ?? 0) || a.order - b.order,
    )
    .slice(0, TYPE_FORMS_MAX)
    .map(({ type, board }) => ({
      id: `type-form:${type.id}`,
      typeId: type.id,
      name: typeFormName(type),
      // The board's tab, as the tab bar names it.
      line: `Each response adds a ${type.label} card to ${board.tab.name}.`,
      color: type.color,
      typeLabel: type.label,
      questions: typeFormQuestions(type),
    }));
}

// The form a For You suggestion makes for `type`: named `heading` (the tab's own name) or for the type, one question
// per field a respondent can fill, each mapped to it, its responses going to the first column the type uses on the
// first board that takes it. Null when no board takes the type (nothing would show its cards).
export function planTypeForm({
  type,
  tabs,
  types,
  heading,
  random = Math.random,
}: {
  type: ItemTypeDef;
  tabs: readonly Tab[];
  types: readonly ItemTypeDef[];
  heading?: string | undefined;
  random?: () => number;
}): FormDefinition | null {
  const home = homeOf(placedBoards(tabs), types, type);
  if (!home) return null;
  const blank: FormDefinition = {
    v: FORM_VERSION,
    heading: cutText(heading?.trim() || typeFormName(type), NAME_MAX),
    sections: [{ id: newFormPartId('s', random), title: '', questions: [] }],
    destination: { tabId: home.board.tab.id, typeId: type.id, status: home.status },
  };
  return withTypeQuestions(blank, type, () => newFormPartId('q', random));
}
