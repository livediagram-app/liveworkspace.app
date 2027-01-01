// What a visitor wrote in a form, as rows to show them again (docs/specs/040-publishing/hosting.md "When it can't be
// sent"): each answer under its question's words, which the build keeps beside the form (`_host/contact.json`,
// `_host/forms.json`, never served). A build from before the words were kept names them "Answer 1", "Answer 2".
import { TOKEN_FIELD } from './challenge';
import { readHostFile } from './host-files';

export type FormKind = 'form' | 'contact';
type Site = { siteId: string; buildId: string };

/** How an answer is changed on the host's own page; null for one that can only be changed where it was asked. */
type Input = 'line' | 'area' | 'email' | 'tel' | 'url' | 'decimal' | null;
/** A form's question: its field's name in the post, its words, and how its answer is changed. */
export type Field = { name: string; label: string; input: Input; tick?: true; day?: true };
/** One answer as it was written. */
export type Row = Field & { values: string[] };

/** A Contact form's field kinds, then liveplanner's question types. Any other answer is a choice, a date or a mark,
 *  which the host has no control for. */
const INPUTS: Readonly<Record<string, Input>> = {
  text: 'line',
  textarea: 'area',
  short: 'line',
  paragraph: 'area',
  email: 'email',
  phone: 'tel',
  link: 'url',
  number: 'decimal',
};

/** A field's name: a Contact form's node id, or `q.` and a question's id. */
const NAME: Readonly<Record<FormKind, RegExp>> = {
  contact: /^(?!_)[A-Za-z0-9_-]{1,100}$/,
  form: /^q\.[A-Za-z0-9_.:-]{1,100}$/,
};
/** The most answers shown that the build doesn't name: a post can carry any number. */
const UNNAMED_MAX = 50;

/** Whether a posted name is an answer's, not one of the form's own parts. */
const isAnswer = (kind: FormKind, name: string): boolean =>
  NAME[kind].test(name) && name !== 'website' && name !== TOKEN_FIELD;

/** The name an answer's field has in the post, from its id. */
const nameOf = (kind: FormKind, id: string): string => (kind === 'form' ? `q.${id}` : id);

type Kept = { id?: unknown; label?: unknown; kind?: unknown; type?: unknown };

/** A form's questions in the page's order, or none when the build doesn't say. */
export async function fieldsOf(
  bucket: R2Bucket,
  site: Site,
  kind: FormKind,
  target: string,
): Promise<Field[]> {
  let kept: unknown;
  try {
    if (kind === 'contact') {
      type File = { contacts: Record<string, { fields?: unknown }> };
      kept = (await readHostFile<File>(bucket, site, 'contact'))?.contacts?.[target]?.fields;
    } else {
      type File = { forms: Record<string, { fields?: unknown }> };
      kept = (await readHostFile<File>(bucket, site, 'forms'))?.forms?.[target]?.fields;
    }
  } catch {
    return [];
  }
  if (!Array.isArray(kept)) return [];
  return (kept as Kept[]).flatMap((f) => {
    if (typeof f?.id !== 'string' || typeof f.label !== 'string') return [];
    const type = String(f.kind ?? f.type);
    return {
      name: nameOf(kind, f.id),
      label: f.label,
      input: INPUTS[type] ?? null,
      ...(type === 'checkbox' ? { tick: true as const } : {}),
      ...(type === 'date' || type === 'datetime' ? { day: true as const } : {}),
    };
  });
}

/** What was written, in the form's order: the answers given, and any of `also` left empty. */
export function rowsOf(
  form: URLSearchParams,
  kind: FormKind,
  fields: readonly Field[],
  also: ReadonlySet<string>,
): Row[] {
  const rows: Row[] = [];
  const named = new Set<string>();
  const valuesOf = (name: string) => form.getAll(name).filter((v) => v.trim());
  for (const f of fields) {
    named.add(f.name);
    const values = valuesOf(f.name);
    if (values.length || also.has(f.name)) rows.push({ ...f, values });
  }
  let n = 0;
  for (const name of new Set([...form.keys(), ...also])) {
    if (named.has(name) || !isAnswer(kind, name) || n >= UNNAMED_MAX) continue;
    const values = valuesOf(name);
    if (!values.length && !also.has(name)) continue;
    n += 1;
    rows.push({ name, label: `Answer ${n}`, input: null, values });
  }
  return rows;
}
