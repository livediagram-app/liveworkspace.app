// A form's change as a patch (docs/specs/012-collaboration/collab-race-hardening.md "A form's changes travel with what
// changed"; blueprint docs/specs/030-forms/blueprints/forms.md §6f).
//
// The whole form sits in one tab field, `form`. A receiver that put a peer's whole form into its undo snapshots left its
// own Undo nothing to take back. A patch names only what changed, sections and questions by id, so a receiver changes
// only that, on screen and in each snapshot. It rides beside the whole form, which an older editor takes as before.
//
// Pure. `formPatch` diffs two forms; `applyFormPatch` applies one that `isFormPatch` passed. No value is normalised here:
// `readForm` settles a form on every read.
import type { FormDefinition, FormQuestion, FormSection } from '@liveplanner/forms';
import {
  asChange,
  fieldChanges,
  isChange,
  isChangeMap,
  isId,
  isIdList,
  isListChange,
  isObject,
  isOrderChange,
  mergeList,
  orderChange,
  placed,
  same,
  withChange,
  withoutKeyMap,
  withoutKeys,
  type FieldChange,
  type ListChange,
  type OrderChange,
} from './id-patch';

type QuestionChange = FieldChange & { options?: ListChange };

export type FormPatch = {
  // The form's own fields, and paths into where its responses go: `sheet.columns.<key>`, `destination.<field>`,
  // `destination.fixed.<field id>`.
  set?: Record<string, unknown>;
  clear?: string[];
  // Lists without ids in those targets (LIST_PATHS).
  lists?: Record<string, ListChange>;
  // The sheet the `sheet.` paths are of.
  sheetId?: string;
  // Changed fields by id.
  sections?: Record<string, FieldChange>;
  questions?: Record<string, QuestionChange>;
  // Added whole (a section without its questions, which are placed by `sectionQuestions`) and removed.
  addSections?: Omit<FormSection, 'questions'>[];
  removeSections?: string[];
  addQuestions?: FormQuestion[];
  removeQuestions?: string[];
  // The sections' order, and each section's questions, where something moved or was added.
  order?: OrderChange;
  sectionQuestions?: Record<string, OrderChange>;
};

// The most ids or entries one list of a frame names, well past the 100 questions of a form, so a forged one can't make a
// receiver loop. Safe range: 200 (every question replaced) to ~1,000.
export const FORM_PATCH_IDS_MAX = 256;

const LIST_PATHS = ['sheet.fixed', 'destination.typeRules'];
const MAP_PATHS = ['sheet.columns', 'destination.fixed'];
// What identifies a sheet is never changed by a path: another sheet travels whole.
const FIXED_PATHS = new Set(['sheet.sheetId', 'sheet.tabId']);

type Loose = Record<string, unknown>;

// A form whose sections and questions each have an id of their own: what can be matched by id.
function isKeyed(form: unknown): form is FormDefinition {
  if (!isObject(form) || !Array.isArray(form['sections'])) return false;
  const sections = new Set<string>();
  const questions = new Set<string>();
  for (const s of form['sections'] as unknown[]) {
    if (!isObject(s) || !isId(s['id']) || sections.has(s['id']) || !Array.isArray(s['questions']))
      return false;
    sections.add(s['id']);
    for (const q of s['questions'] as unknown[]) {
      if (!isObject(q) || !isId(q['id']) || questions.has(q['id'])) return false;
      questions.add(q['id']);
    }
  }
  return true;
}

const keysOf = (a: object, b: object, except: readonly string[]): Set<string> => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of except) keys.delete(k);
  return keys;
};

function changeOf(before: object, after: object, except: readonly string[]): FieldChange | null {
  return asChange(fieldChanges(before as Loose, after as Loose, keysOf(before, after, except)));
}

const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);

// Where responses go is compared part by part while it is the same sheet, or a board on both sides.
function targetIsShared(key: 'sheet' | 'destination', before: Loose, after: Loose): boolean {
  const [a, b] = [before[key], after[key]];
  if (!isObject(a) || !isObject(b)) return false;
  return key === 'destination' || (a['sheetId'] === b['sheetId'] && a['tabId'] === b['tabId']);
}

/** What changed between two forms: `{}` when nothing did, null when either is no form that can be matched by id (it then
 *  travels whole). */
export function formPatch(before: unknown, after: unknown): FormPatch | null {
  if (!isKeyed(before) || !isKeyed(after)) return null;
  const set: Record<string, unknown> = {};
  const clear: string[] = [];
  const lists: Record<string, ListChange> = {};
  const patch: FormPatch = {};
  const note = (a: Loose, b: Loose, keys: Iterable<string>, prefix = '') => {
    const c = fieldChanges(a, b, keys, prefix);
    Object.assign(set, c.set);
    clear.push(...c.clear);
  };
  const was = before as unknown as Loose;
  const now = after as unknown as Loose;
  const shared = (['sheet', 'destination'] as const).filter((k) => targetIsShared(k, was, now));
  note(was, now, keysOf(before, after, ['sections', ...shared]));
  for (const key of shared) {
    const [a, b] = [was[key] as Loose, now[key] as Loose];
    for (const field of keysOf(a, b, [])) {
      const path = `${key}.${field}`;
      const [x, y] = [a[field], b[field]];
      if (same(x, y)) continue;
      if (MAP_PATHS.includes(path)) {
        const [from, to] = [isObject(x) ? x : {}, isObject(y) ? y : {}];
        note(from, to, keysOf(from, to, []), `${path}.`);
      } else if (LIST_PATHS.includes(path) && Array.isArray(x ?? []) && Array.isArray(y ?? []))
        lists[path] = { was: (x ?? []) as unknown[], now: (y ?? []) as unknown[] };
      else note(a, b, [field], `${key}.`);
    }
    if (key === 'sheet') patch.sheetId = a['sheetId'] as string;
  }
  if (![...Object.keys(set), ...clear, ...Object.keys(lists)].some((k) => k.startsWith('sheet.')))
    delete patch.sheetId;

  const sectionWas = new Map(before.sections.map((s) => [s.id, s]));
  const questionWas = new Map(before.sections.flatMap((s) => s.questions.map((q) => [q.id, q])));
  const sections: Record<string, FieldChange> = {};
  const questions: Record<string, QuestionChange> = {};
  const addSections: FormPatch['addSections'] = [];
  const addQuestions: FormQuestion[] = [];
  const sectionQuestions: Record<string, OrderChange> = {};
  const questionNow = new Set<string>();
  for (const s of after.sections) {
    const prev = sectionWas.get(s.id);
    const { questions: mine, ...own } = s;
    if (!prev) addSections.push(own);
    else {
      const change = changeOf(prev, s, ['id', 'questions']);
      if (change) sections[s.id] = change;
    }
    const order = orderChange(ids(prev?.questions ?? []), ids(mine));
    if (order) sectionQuestions[s.id] = order;
    for (const q of mine) {
      questionNow.add(q.id);
      const had = questionWas.get(q.id);
      if (!had) {
        addQuestions.push(q);
        continue;
      }
      // Options merge entry by entry while the question is of one type.
      const listed =
        had.type === q.type &&
        Array.isArray(had.options) &&
        Array.isArray(q.options) &&
        !same(had.options, q.options);
      const change = changeOf(had, q, listed ? ['id', 'options'] : ['id']);
      if (change || listed)
        questions[q.id] = {
          ...change,
          ...(listed ? { options: { was: had.options!, now: q.options! } } : {}),
        };
    }
  }
  const sectionNow = new Set(ids(after.sections));
  const removeSections = [...sectionWas.keys()].filter((id) => !sectionNow.has(id));
  const removeQuestions = [...questionWas.keys()].filter((id) => !questionNow.has(id));
  const order = orderChange(ids(before.sections), ids(after.sections));
  if (Object.keys(set).length) patch.set = set;
  if (clear.length) patch.clear = clear;
  if (Object.keys(lists).length) patch.lists = lists;
  if (Object.keys(sections).length) patch.sections = sections;
  if (Object.keys(questions).length) patch.questions = questions;
  if (addSections.length) patch.addSections = addSections;
  if (removeSections.length) patch.removeSections = removeSections;
  if (addQuestions.length) patch.addQuestions = addQuestions;
  if (removeQuestions.length) patch.removeQuestions = removeQuestions;
  if (order) patch.order = order;
  if (Object.keys(sectionQuestions).length) patch.sectionQuestions = sectionQuestions;
  return patch;
}

const mapOf = (v: unknown, ok: (x: unknown) => boolean): boolean => {
  if (v === undefined) return true;
  if (!isObject(v)) return false;
  const entries = Object.entries(v);
  return entries.length <= FORM_PATCH_IDS_MAX && entries.every(([k, x]) => isId(k) && ok(x));
};
const wholes = (v: unknown): boolean =>
  v === undefined ||
  (Array.isArray(v) &&
    v.length <= FORM_PATCH_IDS_MAX &&
    v.every((x) => isObject(x) && isId(x['id'])));
const isList = (v: unknown) => isListChange(v, FORM_PATCH_IDS_MAX);
const isOrder = (v: unknown) => isOrderChange(v, FORM_PATCH_IDS_MAX);

function checkFormPatch(v: unknown): v is FormPatch {
  if (!isObject(v)) return false;
  const formKey = (k: string) => k !== 'sections' && k !== 'v' && !FIXED_PATHS.has(k);
  return (
    isChange({ set: v['set'], clear: v['clear'] }, formKey) &&
    (v['sheetId'] === undefined || isId(v['sheetId'])) &&
    mapOf(v['lists'], isList) &&
    Object.keys(v['lists'] ?? {}).every((k) => LIST_PATHS.includes(k)) &&
    isChangeMap(v['sections'], (k) => k !== 'id' && k !== 'questions', FORM_PATCH_IDS_MAX) &&
    isChangeMap(v['questions'], (k) => k !== 'id', FORM_PATCH_IDS_MAX) &&
    Object.values(v['questions'] ?? {}).every(
      (c: QuestionChange) => c.options === undefined || isList(c.options),
    ) &&
    [v['addSections'], v['addQuestions']].every(wholes) &&
    [v['removeSections'], v['removeQuestions']].every(
      (l) => l === undefined || isIdList(l, FORM_PATCH_IDS_MAX),
    ) &&
    (v['order'] === undefined || isOrder(v['order'])) &&
    mapOf(v['sectionQuestions'], isOrder)
  );
}

// One op's patch reaches the present, the save baseline and up to 500 undo snapshots: checked once.
const checked = new WeakMap<object, boolean>();

/** Is this a well-formed patch frame? Values are settled by `readForm` on every read. */
export function isFormPatch(v: unknown): v is FormPatch {
  if (!isObject(v)) return false;
  let ok = checked.get(v);
  if (ok === undefined) checked.set(v, (ok = checkFormPatch(v)));
  return ok;
}

// `form` with one path into `sheet` or `destination` set, or removed when `value` is undefined. A target that is not
// here, or a sheet other than the one meant, takes nothing.
function withPath(form: Loose, path: string, sheetId: string | undefined, value: unknown): Loose {
  const [key, field, ...rest] = path.split('.') as [string, string, ...string[]];
  const target = form[key];
  if (!isObject(target) || (key === 'sheet' && target['sheetId'] !== sheetId)) return form;
  const change = (k: string): FieldChange =>
    value === undefined ? { clear: [k] } : { set: { [k]: value } };
  if (rest.length === 0) {
    const next = withChange(target, change(field));
    return next === target ? form : { ...form, [key]: next };
  }
  const map = isObject(target[field]) ? target[field] : {};
  const next = withChange(map, change(rest.join('.')));
  if (next === map) return form;
  const { [field]: _was, ...others } = target;
  const kept = Object.keys(next).length ? { ...target, [field]: next } : others;
  return { ...form, [key]: kept };
}

function withFormFields(form: Loose, patch: FormPatch): Loose {
  const isPath = (k: string) => k.includes('.');
  const own: FieldChange = {
    set: Object.fromEntries(
      Object.entries(patch.set ?? {}).filter(([k, v]) => {
        // A form never goes back to fewer rounds (docs/specs/030-forms/forms.md "What else meets rounds").
        if (k === 'rounds')
          return Array.isArray(v) && v.length >= ((form['rounds'] as unknown[])?.length ?? 0);
        return !isPath(k);
      }),
    ),
    clear: (patch.clear ?? []).filter((k) => !isPath(k) && k !== 'rounds'),
  };
  let next = withChange(form, own);
  for (const [k, v] of Object.entries(patch.set ?? {}))
    if (isPath(k)) next = withPath(next, k, patch.sheetId, v);
  for (const k of patch.clear ?? [])
    if (isPath(k)) next = withPath(next, k, patch.sheetId, undefined);
  for (const [path, { was, now }] of Object.entries(patch.lists ?? {})) {
    const [key, field] = path.split('.') as [string, string];
    const local = (next[key] as Loose | undefined)?.[field];
    const merged = mergeList(was, now, Array.isArray(local) ? local : []);
    // An empty list is kept as none, as `readForm` keeps it.
    next = withPath(next, path, patch.sheetId, merged.length ? merged : undefined);
  }
  return next;
}

function withQuestionChange(q: FormQuestion, change: QuestionChange | undefined): FormQuestion {
  if (!change) return q;
  const next = withChange(q, change);
  if (!change.options || !Array.isArray(next.options)) return next;
  const options = mergeList(change.options.was, change.options.now, next.options) as string[];
  return same(options, next.options) ? next : { ...next, options };
}

// The sections with what was removed gone, and what was added or moved in its place.
function withStructure(sections: FormSection[], patch: FormPatch): FormSection[] {
  const { addSections, removeSections, addQuestions, removeQuestions } = patch;
  if (
    !addSections &&
    !removeSections &&
    !addQuestions &&
    !removeQuestions &&
    !patch.order &&
    !patch.sectionQuestions
  )
    return sections;
  const gone = new Set(removeQuestions ?? []);
  const goneSections = new Set(removeSections ?? []);
  const question = new Map<string, FormQuestion>();
  for (const s of sections) for (const q of s.questions) if (!gone.has(q.id)) question.set(q.id, q);
  for (const q of addQuestions ?? [])
    if (!gone.has(q.id) && !question.has(q.id)) question.set(q.id, q);
  const section = new Map<string, FormSection>();
  const held = new Map<string, string[]>();
  for (const s of sections) {
    if (goneSections.has(s.id)) continue;
    section.set(s.id, s);
    held.set(
      s.id,
      ids(s.questions).filter((id) => question.has(id)),
    );
  }
  for (const s of addSections ?? []) {
    if (goneSections.has(s.id) || section.has(s.id)) continue;
    section.set(s.id, { ...s, questions: [] });
    held.set(s.id, []);
  }
  // Each question goes to one section: the one whose list says it moved there.
  const lists = Object.entries(patch.sectionQuestions ?? {}).filter(([id]) => held.has(id));
  const moving = new Set(lists.flatMap(([, order]) => order.moved));
  for (const [id, list] of held) {
    const order = lists.find(([to]) => to === id)?.[1];
    const stays = new Set(order?.moved ?? []);
    held.set(
      id,
      list.filter((q) => !moving.has(q) || stays.has(q)),
    );
  }
  const taken = new Set<string>();
  for (const [id, order] of lists) {
    const next = placed(held.get(id)!, order, (q) => question.has(q) && !taken.has(q));
    for (const q of order.moved) taken.add(q);
    held.set(id, next);
  }
  let order = [...held.keys()];
  if (patch.order) order = placed(order, patch.order, (id) => section.has(id));
  // A question left without a section (its own is gone here) goes to the last one, never away.
  const homed = new Set([...held.values()].flat());
  const last = order.at(-1);
  if (last !== undefined)
    held.set(last, [...held.get(last)!, ...[...question.keys()].filter((id) => !homed.has(id))]);
  return order.map((id) => {
    const s = section.get(id)!;
    const list = held.get(id)!;
    return same(ids(s.questions), list)
      ? s
      : { ...s, questions: list.map((q) => question.get(q)!) };
  });
}

/** `form` with a patch that `isFormPatch` passed: `form` itself when it changes nothing, null when `form` is no form that
 *  can be matched by id. */
export function applyFormPatch(form: unknown, patch: FormPatch): FormDefinition | null {
  if (!isKeyed(form)) return null;
  const { sections: fields, questions } = patch;
  let sections = withStructure(form.sections, patch);
  if (fields || questions)
    sections = sections.map((s) => {
      const next = withChange(s, fields?.[s.id]);
      if (!questions) return next;
      const list = next.questions.map((q) => withQuestionChange(q, questions[q.id]));
      return list.every((q, i) => q === next.questions[i]) ? next : { ...next, questions: list };
    });
  const kept =
    sections.length === form.sections.length && sections.every((s, i) => s === form.sections[i]);
  const base = kept ? form : { ...form, sections };
  return withFormFields(base as unknown as Loose, patch) as unknown as FormDefinition;
}

/** The field keys a patch writes, for holding them until the room orders it (own-element-writes.ts): the form's
 *  (`heading`), a section's (`s:<id>:title`) and a question's (`q:<id>:prompt`). Lists and order merge, so are not held. */
export function formPatchFields(patch: FormPatch): string[] {
  const named = (c: FieldChange) => [...Object.keys(c.set ?? {}), ...(c.clear ?? [])];
  const under = (prefix: string, map: Record<string, FieldChange> | undefined) =>
    Object.entries(map ?? {}).flatMap(([id, c]) => named(c).map((k) => `${prefix}:${id}:${k}`));
  return [...named(patch), ...under('s', patch.sections), ...under('q', patch.questions)];
}

/** The patch without the fields `held` names (formPatchFields' keys); the patch itself when it names none. */
export function withoutFormFields(patch: FormPatch, held: (key: string) => boolean): FormPatch {
  if (!formPatchFields(patch).some(held)) return patch;
  const { set: _s, clear: _c, sections: _x, questions: _q, ...rest } = patch;
  const sections = withoutKeyMap(patch.sections, held, 's');
  const questions: Record<string, QuestionChange> = {};
  for (const [id, change] of Object.entries(patch.questions ?? {})) {
    const kept = withoutKeys(change, held, (k) => `q:${id}:${k}`);
    if (kept || change.options)
      questions[id] = { ...kept, ...(change.options ? { options: change.options } : {}) };
  }
  return {
    ...rest,
    ...withoutKeys(patch, held, (k) => k),
    ...(sections ? { sections } : {}),
    ...(Object.keys(questions).length ? { questions } : {}),
  };
}
