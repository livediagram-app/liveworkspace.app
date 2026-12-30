// The Form tab builder's edits (docs/specs/030-forms/forms.md "Building a form", blueprint §12, §15), shared by the
// editor and agents: pure functions from a form to the next form, so each is one undo step when committed and each is
// tested apart from the page. Ids come from `newId` (newFormPartId).
import { cutText } from '@liveworkspace/model-core/text-cut';
import {
  OPTIONS_MAX,
  OPTION_MAX,
  PROMPT_MAX,
  QUESTIONS_MAX,
  RATING_SCALE_DEFAULT,
  SECTIONS_MAX,
} from './limits';
import { TITLE_TYPES } from './mapping';
import { AGREE_OPTIONS, NPS_HIGH_LABEL, NPS_LOW_LABEL } from './nps';
import {
  questionsOf,
  type AnswerTarget,
  type ContentBlock,
  type FormDefinition,
  type FormQuestion,
  type FormSection,
  type QuestionType,
} from './model';

type NewId = (prefix: 'q' | 's') => string;

type QuestionAt = { section: number; index: number };

export function findQuestion(form: FormDefinition, id: string): QuestionAt | null {
  for (let s = 0; s < form.sections.length; s += 1) {
    const index = form.sections[s]!.questions.findIndex((q) => q.id === id);
    if (index >= 0) return { section: s, index };
  }
  return null;
}

export function questionById(form: FormDefinition, id: string | null): FormQuestion | undefined {
  if (!id) return undefined;
  const at = findQuestion(form, id);
  return at ? form.sections[at.section]!.questions[at.index] : undefined;
}

function withSections(form: FormDefinition, sections: FormSection[]): FormDefinition {
  return { ...form, sections };
}

function mapQuestion(
  form: FormDefinition,
  id: string,
  fn: (q: FormQuestion) => FormQuestion,
): FormDefinition {
  const at = findQuestion(form, id);
  if (!at) return form;
  const sections = form.sections.map((s, i) =>
    i === at.section
      ? { ...s, questions: s.questions.map((q, j) => (j === at.index ? fn(q) : q)) }
      : s,
  );
  return withSections(form, sections);
}

// The settings a new question of each type starts with.
export function blankQuestion(type: QuestionType, id: string): FormQuestion {
  const q: FormQuestion = { id, type, prompt: '' };
  if (type === 'single' || type === 'multi') q.options = ['Option 1', 'Option 2'];
  if (type === 'rating') {
    q.scale = RATING_SCALE_DEFAULT;
    q.style = 'stars';
  }
  if (type === 'nps') {
    q.lowLabel = NPS_LOW_LABEL;
    q.highLabel = NPS_HIGH_LABEL;
  }
  if (type === 'agree') q.options = [...AGREE_OPTIONS];
  return q;
}

export const canAddQuestion = (form: FormDefinition) => questionsOf(form).length < QUESTIONS_MAX;
export const canAddSection = (form: FormDefinition) => form.sections.length < SECTIONS_MAX;

// A content block of `block`'s kind (forms.md "Content blocks"): a callout starts as Info, the rest empty.
export function blankContent(block: ContentBlock, id: string): FormQuestion {
  const q: FormQuestion = { id, type: 'content', prompt: '', block };
  if (block === 'callout') q.tone = 'info';
  return q;
}

// A new question after `afterId` (in its section), else at the end of section `inSection` (the last when not given).
// `block` makes a content block of that kind instead.
export function addQuestion(
  form: FormDefinition,
  type: QuestionType,
  afterId: string | null,
  newId: NewId,
  opts: { inSection?: string; block?: ContentBlock } = {},
): { form: FormDefinition; id: string | null } {
  if (!canAddQuestion(form)) return { form, id: null };
  const q =
    type === 'content'
      ? blankContent(opts.block ?? 'text', newId('q'))
      : blankQuestion(type, newId('q'));
  const at = afterId ? findQuestion(form, afterId) : null;
  const named = opts.inSection ? form.sections.findIndex((s) => s.id === opts.inSection) : -1;
  const section = at ? at.section : named >= 0 ? named : form.sections.length - 1;
  const index = at ? at.index + 1 : form.sections[section]!.questions.length;
  const sections = form.sections.map((s, i) =>
    i === section
      ? { ...s, questions: [...s.questions.slice(0, index), q, ...s.questions.slice(index)] }
      : s,
  );
  return { form: withSections(form, sections), id: q.id };
}

// A copy below the question; a copy never goes to Title or a field (two answers would fight over one place).
export function duplicateQuestion(
  form: FormDefinition,
  id: string,
  newId: NewId,
): { form: FormDefinition; id: string | null } {
  const at = findQuestion(form, id);
  if (!at || !canAddQuestion(form)) return { form, id: null };
  const { goesTo: _goesTo, ...rest } = form.sections[at.section]!.questions[at.index]!;
  const copy: FormQuestion = {
    ...rest,
    id: newId('q'),
    ...(rest.options ? { options: [...rest.options] } : {}),
  };
  const sections = form.sections.map((s, i) =>
    i === at.section
      ? {
          ...s,
          questions: [
            ...s.questions.slice(0, at.index + 1),
            copy,
            ...s.questions.slice(at.index + 1),
          ],
        }
      : s,
  );
  return { form: withSections(form, sections), id: copy.id };
}

export function deleteQuestion(form: FormDefinition, id: string): FormDefinition {
  const at = findQuestion(form, id);
  if (!at) return form;
  return withSections(
    form,
    form.sections.map((s, i) =>
      i === at.section ? { ...s, questions: s.questions.filter((q) => q.id !== id) } : s,
    ),
  );
}

// The question after the one deleted, else before it: where selection goes.
export function neighbourOf(form: FormDefinition, id: string): string | null {
  const all = questionsOf(form);
  const i = all.findIndex((q) => q.id === id);
  if (i < 0) return null;
  return all[i + 1]?.id ?? all[i - 1]?.id ?? null;
}

// One place up or down in form order, crossing into the next or previous section at its edge.
export function moveQuestion(form: FormDefinition, id: string, by: -1 | 1): FormDefinition {
  const at = findQuestion(form, id);
  if (!at) return form;
  const section = form.sections[at.section]!;
  const q = section.questions[at.index]!;
  const sections = form.sections.map((s) => ({ ...s, questions: [...s.questions] }));
  const next = at.index + by;
  if (next >= 0 && next < section.questions.length) {
    sections[at.section]!.questions.splice(at.index, 1);
    sections[at.section]!.questions.splice(next, 0, q);
    return withSections(form, sections);
  }
  const target = at.section + by;
  if (target < 0 || target >= sections.length) return form;
  sections[at.section]!.questions.splice(at.index, 1);
  // Into the neighbouring section: at its end going up, its start going down.
  if (by < 0) sections[target]!.questions.push(q);
  else sections[target]!.questions.unshift(q);
  return withSections(form, sections);
}

// `id` placed at `index` of section `section` (a drag's drop).
export function placeQuestion(
  form: FormDefinition,
  id: string,
  section: number,
  index: number,
): FormDefinition {
  const at = findQuestion(form, id);
  if (!at || section < 0 || section >= form.sections.length) return form;
  const q = form.sections[at.section]!.questions[at.index]!;
  const sections = form.sections.map((s) => ({
    ...s,
    questions: s.questions.filter((x) => x.id !== id),
  }));
  // A drop below its own place in the same section counts the gap it left.
  const target = section === at.section && index > at.index ? index - 1 : index;
  const list = sections[section]!.questions;
  list.splice(Math.max(0, Math.min(target, list.length)), 0, q);
  const moved = withSections(form, sections);
  return JSON.stringify(moved.sections) === JSON.stringify(form.sections) ? form : moved;
}

export function updateQuestion(
  form: FormDefinition,
  id: string,
  patch: Partial<Omit<FormQuestion, 'id' | 'type'>>,
): FormDefinition {
  return mapQuestion(form, id, (q) => {
    const next: FormQuestion = { ...q, ...patch };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete next[k as keyof FormQuestion];
    }
    return next;
  });
}

// A new type keeps the prompt, help and required; options carry between the two choice types, and from
// an Agree or Disagree to either; anything the new type
// cannot use goes, and so does a Title mapping it cannot take (a field mapping is checked where it is shown, as a
// field may fit or not by its options).
export function setQuestionType(
  form: FormDefinition,
  id: string,
  type: QuestionType,
): FormDefinition {
  return mapQuestion(form, id, (q) => {
    // A content block never becomes a question, nor a question a block.
    if (q.type === type || q.type === 'content' || type === 'content') return q;
    const next = blankQuestion(type, q.id);
    next.prompt = q.prompt;
    if (q.help) next.help = q.help;
    if (q.required) next.required = true;
    const choice = (t: QuestionType) => t === 'single' || t === 'multi';
    if ((choice(q.type) || q.type === 'agree') && choice(type)) {
      next.options = [...(q.options ?? [])];
      if (q.other) next.other = true;
    }
    if (q.goesTo?.to === 'title' && TITLE_TYPES.includes(type)) next.goesTo = q.goesTo;
    if (q.goesTo?.to === 'field') next.goesTo = q.goesTo;
    return next;
  });
}

// Where the answer goes. Title is one question's at most: taking it moves it here.
export function setTarget(form: FormDefinition, id: string, target: AnswerTarget): FormDefinition {
  const unset = (q: FormQuestion): FormQuestion => {
    const { goesTo: _g, ...rest } = q;
    return rest;
  };
  const taken = (q: FormQuestion) =>
    q.id !== id &&
    ((target.to === 'title' && q.goesTo?.to === 'title') ||
      (target.to === 'field' && q.goesTo?.to === 'field' && q.goesTo.fieldId === target.fieldId));
  return withSections(
    form,
    form.sections.map((s) => ({
      ...s,
      questions: s.questions.map((q) => {
        if (q.id === id) return target.to === 'description' ? unset(q) : { ...q, goesTo: target };
        return taken(q) ? unset(q) : q;
      }),
    })),
  );
}

// --- Options ----------------------------------------------------------------------------------------------------

export function setOptions(form: FormDefinition, id: string, options: string[]): FormDefinition {
  const before = questionById(form, id)?.options ?? [];
  const next = mapQuestion(form, id, (q) => ({ ...q, options: options.slice(0, OPTIONS_MAX) }));
  return withOptionRenamed(next, id, before);
}

// The one option a change of a question's options renamed: the same places, all but one as they were, and that one's
// old name gone from the list and its new one new to it. Null for any other change (one added, removed or moved,
// several replaced at once).
function renamedOption(
  before: readonly string[],
  after: readonly string[],
): { from: string; to: string } | null {
  if (before.length !== after.length) return null;
  const changed = after.flatMap((o, i) => (o === before[i] ? [] : [i]));
  if (changed.length !== 1) return null;
  const from = before[changed[0]!]!;
  const to = after[changed[0]!]!;
  return after.includes(from) || before.includes(to) ? null : { from, to };
}

/** `form`, whose question `id` offered `before` until this change, with what names an option it renamed following the
 *  new name (docs/specs/030-forms/forms.md "Showing a section only sometimes"): section rules, card type rules and the
 *  question's own default answer. The same form when no option was renamed. */
export function withOptionRenamed(
  form: FormDefinition,
  id: string,
  before: readonly string[],
): FormDefinition {
  const renamed = renamedOption(before, questionById(form, id)?.options ?? []);
  if (!renamed) return form;
  const { from, to } = renamed;
  const follow = <R extends { questionId: string; anyOf: string[] }>(rule: R): R =>
    rule.questionId === id && rule.anyOf.includes(from)
      ? { ...rule, anyOf: [...new Set(rule.anyOf.map((a) => (a === from ? to : a)))] }
      : rule;
  const kept = mapQuestion(form, id, (q) => {
    if (q.fallback === from) return { ...q, fallback: to };
    return Array.isArray(q.fallback) && q.fallback.includes(from)
      ? { ...q, fallback: q.fallback.map((a) => (a === from ? to : a)) }
      : q;
  });
  const next = withSections(
    kept,
    kept.sections.map((s) => (s.showIf ? { ...s, showIf: follow(s.showIf) } : s)),
  );
  const rules = next.destination?.typeRules;
  return rules
    ? { ...next, destination: { ...next.destination!, typeRules: rules.map(follow) } }
    : next;
}

// A name not already among `options` (ignoring case): "Option 3", or "Option 3 (2)" style when needed.
export function nextOptionName(options: readonly string[]): string {
  const taken = new Set(options.map((o) => o.toLowerCase()));
  for (let n = options.length + 1; ; n += 1) {
    const name = `Option ${n}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
}

// A list's own mark at the start of a line ("1.", "2)", "-", "•"), which is not part of the question.
const LIST_MARK = /^(?:[-*•–]|\d{1,3}[.)])\s+/;

// Lines pasted into a question's empty wording (forms.md "The form card, top to bottom", pasting a list): the first
// words this question, each line after it a new question of the same type under it, in order, until the form holds
// as many as it can. Blank lines and list marks are dropped; a wording is cut at its limit. Null for fewer than two
// lines (an ordinary paste) or a question that is not there. `ids`: the questions added, the last the one to select.
export function pastedQuestions(
  form: FormDefinition,
  id: string,
  text: string,
  newId: NewId,
): { form: FormDefinition; ids: string[] } | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => cutText(l.trim().replace(LIST_MARK, '').trim(), PROMPT_MAX))
    .filter(Boolean);
  const at = findQuestion(form, id);
  if (lines.length < 2 || !at) return null;
  const type = form.sections[at.section]!.questions[at.index]!.type;
  let next = updateQuestion(form, id, { prompt: lines[0]! });
  const ids: string[] = [];
  let after = id;
  for (const line of lines.slice(1)) {
    const added = addQuestion(next, type, after, newId);
    if (!added.id) break;
    next = updateQuestion(added.form, added.id, { prompt: line });
    after = added.id;
    ids.push(added.id);
  }
  return { form: next, ids };
}

// Lines pasted into an option: each a new option after it, blanks and repeats dropped.
export function pastedOptions(
  options: readonly string[],
  index: number,
  text: string,
): string[] | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => cutText(l.trim(), OPTION_MAX).trim())
    .filter(Boolean);
  if (lines.length < 2) return null;
  const out = [...options];
  let at = index;
  // The pasted-into option takes the first line when it was empty.
  if (!out[index]?.trim()) {
    out.splice(index, 1);
    at -= 1;
  }
  const seen = new Set(out.map((o) => o.toLowerCase()));
  for (const line of lines) {
    if (seen.has(line.toLowerCase()) || out.length >= OPTIONS_MAX) continue;
    seen.add(line.toLowerCase());
    at += 1;
    out.splice(at, 0, line);
  }
  return out;
}

// --- Sections ---------------------------------------------------------------------------------------------------

// A new section after `afterSection`, taking the questions that followed `afterQuestionId` in it (so Add Section
// splits where you are), else empty at the end.
export function addSection(
  form: FormDefinition,
  newId: NewId,
  afterQuestionId: string | null,
  afterSectionId: string | null = null,
): { form: FormDefinition; id: string | null } {
  if (!canAddSection(form)) return { form, id: null };
  const section: FormSection = { id: newId('s'), title: '', questions: [] };
  const at = afterQuestionId ? findQuestion(form, afterQuestionId) : null;
  if (!at) {
    // Empty, after the section named (its own add bar's), else at the end.
    const after = afterSectionId ? form.sections.findIndex((s) => s.id === afterSectionId) : -1;
    const sections = [...form.sections];
    sections.splice(after >= 0 ? after + 1 : sections.length, 0, section);
    return { form: withSections(form, sections), id: section.id };
  }
  const host = form.sections[at.section]!;
  section.questions = host.questions.slice(at.index + 1);
  const sections = [...form.sections];
  sections.splice(
    at.section,
    1,
    { ...host, questions: host.questions.slice(0, at.index + 1) },
    section,
  );
  return { form: withSections(form, sections), id: section.id };
}

export function updateSection(
  form: FormDefinition,
  id: string,
  patch: Partial<Pick<FormSection, 'title' | 'description' | 'showIf'>>,
): FormDefinition {
  return withSections(
    form,
    form.sections.map((s) => {
      if (s.id !== id) return s;
      const next = { ...s, ...patch };
      if (!next.description) delete next.description;
      // An empty rule is none: the section always shows.
      if (!next.showIf?.anyOf.length) delete next.showIf;
      return next;
    }),
  );
}

// The section `id` placed at `index` (Move Up, Move Down, a drag's drop), its questions with it. A section moved to
// first loses its rule (the first always shows), and every rule that no longer reads an earlier question is broken
// until chosen again (forms.md "The form card, top to bottom": Sections).
export function placeSection(form: FormDefinition, id: string, index: number): FormDefinition {
  const from = form.sections.findIndex((s) => s.id === id);
  const to = Math.max(0, Math.min(index, form.sections.length - 1));
  if (from < 0 || from === to) return form;
  const sections = [...form.sections];
  const [moved] = sections.splice(from, 1);
  sections.splice(to, 0, moved!);
  if (sections[0]!.showIf) {
    const { showIf: _rule, ...first } = sections[0]!;
    sections[0] = first;
  }
  return withSections(form, sections);
}

export function moveSection(form: FormDefinition, id: string, by: -1 | 1): FormDefinition {
  const from = form.sections.findIndex((s) => s.id === id);
  return from < 0 ? form : placeSection(form, id, from + by);
}

// A section removed, its questions joining the section before it (the first section is never removed).
export function deleteSection(form: FormDefinition, id: string): FormDefinition {
  const i = form.sections.findIndex((s) => s.id === id);
  if (i <= 0) return form;
  const sections = [...form.sections];
  const [gone] = sections.splice(i, 1);
  sections[i - 1] = {
    ...sections[i - 1]!,
    questions: [...sections[i - 1]!.questions, ...gone!.questions],
  };
  return withSections(form, sections);
}

// --- The form ---------------------------------------------------------------------------------------------------

export function patchForm(
  form: FormDefinition,
  patch: Partial<Omit<FormDefinition, 'v' | 'sections'>>,
): FormDefinition {
  const next: FormDefinition = { ...form, ...patch };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete next[k as keyof FormDefinition];
  }
  return next;
}
