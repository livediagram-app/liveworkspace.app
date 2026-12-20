// A liveplanner form as the site's own form (connected-content.md "Forms"): its questions as fields the site draws
// natively, the ones it can't (a duration, a colour, a date range, a picture, questions shown only after an answer)
// listed by their prompts so Connect Content can say so. Pure: the reader hands in liveplanner's `GET /api/forms/:code`.
import {
  CONNECTED_LIMITS,
  DRAWN_FIELD_TYPES,
  type ConnectedFieldType,
  type ConnectedForm,
  type ConnectedFormField,
} from './types';

type Question = {
  id?: unknown;
  type?: unknown;
  prompt?: unknown;
  help?: unknown;
  required?: unknown;
  placeholder?: unknown;
  options?: unknown;
  dropdown?: unknown;
  min?: unknown;
  max?: unknown;
  whole?: unknown;
  scale?: unknown;
  lowLabel?: unknown;
  highLabel?: unknown;
  checkLabel?: unknown;
  block?: unknown;
  url?: unknown;
  linkLabel?: unknown;
};
type Section = { title?: unknown; description?: unknown; showIf?: unknown; questions?: unknown };

/** liveplanner's answer to `GET /api/forms/:code`. */
export type PublicFormAnswer =
  | {
      state: 'open';
      form: {
        heading?: unknown;
        description?: unknown;
        sections?: unknown;
        confirmation?: unknown;
      };
    }
  | { state: 'closed'; heading?: unknown; message?: unknown };

const DRAWN = new Set<string>(DRAWN_FIELD_TYPES);
const text = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

function fieldOf(q: Question): ConnectedFormField | null {
  if (typeof q.id !== 'string' || typeof q.type !== 'string' || !DRAWN.has(q.type)) return null;
  const type = q.type as ConnectedFieldType;
  const f: ConnectedFormField = {
    id: q.id.slice(0, 100),
    type,
    label: text(q.prompt) || (type === 'content' ? '' : 'Question'),
    required: q.required === true,
  };
  const help = text(q.help, 1000);
  if (help) f.help = help;
  const placeholder = text(q.placeholder, 200);
  if (placeholder) f.placeholder = placeholder;
  if (Array.isArray(q.options))
    f.options = q.options
      .filter((o): o is string => typeof o === 'string' && o.trim() !== '')
      .slice(0, 100)
      .map((o) => o.slice(0, 200));
  if (q.dropdown === true) f.dropdown = true;
  const min = num(q.min);
  const max = num(q.max);
  if (min !== undefined) f.min = min;
  if (max !== undefined) f.max = max;
  if (q.whole === true) f.whole = true;
  if (type === 'rating') f.scale = Math.max(2, Math.min(10, Math.round(num(q.scale) ?? 5)));
  const low = text(q.lowLabel, 60);
  const high = text(q.highLabel, 60);
  if (low) f.lowLabel = low;
  if (high) f.highLabel = high;
  const check = text(q.checkLabel, 300);
  if (check) f.checkLabel = check;
  if (type === 'content') {
    // A content block: words, a callout, or a link (its label and address). A picture block isn't drawn.
    if (q.block === 'image') return null;
    const words = text(q.linkLabel, 300) || text(q.prompt, 2000);
    if (!words) return null;
    f.text = words;
    if (q.block === 'link' && typeof q.url === 'string' && /^https:\/\//i.test(q.url))
      f.url = q.url.slice(0, 2000);
  }
  if ((type === 'single' || type === 'multi') && !f.options?.length) return null;
  return f;
}

export function formOf(
  answer: PublicFormAnswer,
  meta: { name: string; code: string; version: string },
): ConnectedForm {
  if (answer.state === 'closed') {
    return {
      kind: 'form',
      name: meta.name,
      code: meta.code,
      heading: text(answer.heading, 300) || meta.name,
      description: '',
      fields: [],
      submit: 'Send',
      confirmation: '',
      skipped: [],
      open: false,
      closedMessage: text(answer.message, 1000) || "This form isn't taking answers right now.",
      version: meta.version,
    };
  }
  const form = answer.form;
  const fields: ConnectedFormField[] = [];
  const skipped: string[] = [];
  const sections = Array.isArray(form.sections) ? (form.sections as Section[]) : [];
  for (const section of sections) {
    const questions = Array.isArray(section?.questions) ? (section.questions as Question[]) : [];
    for (const q of questions) {
      // A section shown only after an answer needs the form's own page to follow its rule.
      const field = section.showIf ? null : fieldOf(q);
      if (field && fields.length < CONNECTED_LIMITS.formFields) fields.push(field);
      else if (q && q.type !== 'content') skipped.push(text(q.prompt, 120) || 'A question');
    }
  }
  return {
    kind: 'form',
    name: meta.name,
    code: meta.code,
    heading: text(form.heading, 300) || meta.name,
    description: text(form.description, 2000),
    fields,
    submit: 'Send',
    confirmation: text(form.confirmation, 1000) || 'Thanks, your answers were sent.',
    skipped,
    open: true,
    version: meta.version,
  };
}
