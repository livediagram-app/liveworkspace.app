// Scoring Describe a Document (docs/specs/007-editor/describe-a-document.md "Quality: the eval set"): one case run
// end to end as the dialog runs it, over its recorded replies: the outline read, each row's page drafted on a layout
// the document does not hold yet, every page built on a blank tab of the kind by the engine (drafted-document.ts) and
// fitted by the lint (fit-texts.ts), exactly what the editor commits. Then counted: pages missing, text still over its
// box or over other text, empty or placeholder texts, layouts used twice, bullet lists past a third, slides without
// notes, and texts the fit had to cut. Pure, no model.
import type {
  DocumentDraftKind,
  DocumentPageDraft,
  DraftOutline,
  LintFinding,
} from '@livedocuments/api-schema';
import { pagesOf, type Element, type Tab } from '@livedocuments/document';
import { drawnPx, FIT_MIN_PX, fitDraftedTexts } from '@livedocuments/diagram-lint';
import { withDraftedDocument } from '@livedocuments/edit-operations/pages';
import { draftCatalogue } from '../../page-drafts/page-draft-asks';
import { isPlaceholder } from '../../page-drafts/page-draft-slots';
import type { DraftAsk } from '../../page-drafts/page-draft-steps';
import { replay } from '../recorded';
import { draftDocumentPage, draftOutline } from '../steps';
import type { EvalCase } from './cases';

export type CaseScore = {
  id: string;
  // Rows the outline had, and pages the build made of them (an article's sections).
  rows: number;
  built: number;
  // What the lint still finds on the new pages once fitted: text over its box or over another, and any error.
  findings: LintFinding[];
  // Texts that are empty or a placeholder ("[Insert ...]", "TBD").
  placeholders: string[];
  // Layouts used more than once.
  repeated: string[];
  // Bullet-list layouts past a third of the pages.
  listsOver: number;
  // Slides with no speaker notes.
  missingNotes: number;
  // Texts the fit cut with an ellipsis (counted, not failed: a sign the words ran long).
  cut: number;
  // Texts drawn under FIT_MIN_PX, too small to read across a room.
  small: number;
  // Why the case failed before any page was built.
  failure: string | null;
};

const ROOM: Record<DocumentDraftKind, { orientation: 'landscape' | 'portrait' }> = {
  slide: { orientation: 'landscape' },
  infographic: { orientation: 'portrait' },
  article: { orientation: 'portrait' },
};

/** A tab as New Tab makes it: one blank page whose kind is not chosen yet. */
export function blankTab(kind: DocumentDraftKind): Tab {
  const tab = {
    id: 'eval',
    name: 'Eval',
    elements: [],
    pages: [{ id: 'page-1', ...ROOM[kind] }],
  };
  return tab;
}

const labelOf = (el: Element): string | null => {
  const label = (el as { label?: unknown }).label;
  return typeof label === 'string' ? label : null;
};

const failed = (c: EvalCase, rows: number, failure: string): CaseScore => ({
  id: c.id,
  rows,
  built: 0,
  findings: [],
  placeholders: [],
  repeated: [],
  listsOver: 0,
  missingNotes: 0,
  cut: 0,
  small: 0,
  failure,
});

/** The outline and every page's draft, read from the case's replies through the route's own steps. */
export async function draftCase(
  c: EvalCase,
): Promise<
  { outline: DraftOutline; pages: DocumentPageDraft[] } | { failure: string; rows: number }
> {
  const ask: DraftAsk = replay([c.replies.outline], c.model);
  const outlined = await draftOutline(ask, c.kind, c.input);
  if (!('outline' in outlined)) return { failure: 'outline unreadable', rows: 0 };
  const { outline } = outlined;
  const pages: DocumentPageDraft[] = [];
  const used: string[] = [];
  for (let i = 0; i < outline.rows.length; i += 1) {
    const replies = c.replies.pages[i];
    if (!replies) return { failure: `no replies for row ${i + 1}`, rows: outline.rows.length };
    const step = await draftDocumentPage(
      replay(replies, c.model),
      c.kind,
      outline,
      i,
      used,
      c.input,
    );
    if (!('draft' in step))
      return { failure: `row ${i + 1} not drafted`, rows: outline.rows.length };
    if (step.draft.kind === 'layout') used.push(step.draft.layout);
    pages.push({ draft: step.draft, ...(step.notes ? { notes: step.notes } : {}) });
  }
  return { outline, pages };
}

/** One case, scored. */
export async function scoreCase(c: EvalCase): Promise<CaseScore> {
  const drafted = await draftCase(c);
  if ('failure' in drafted) return failed(c, drafted.rows, drafted.failure);
  const { outline, pages } = drafted;
  const tab = blankTab(c.kind);
  const made = withDraftedDocument(tab, { kind: c.kind, outline, pages });
  if (!made) return failed(c, outline.rows.length, 'not built');
  const added = made.tab.elements.filter((e) => !tab.elements.some((t) => t.id === e.id));
  const ids = added.map((e) => e.id);
  const fitted = fitDraftedTexts(made.tab, ids);
  const fresh = fitted.tab.elements.filter((e) => ids.includes(e.id));
  const labels = fresh.flatMap((e) => {
    const l = labelOf(e);
    return l === null ? [] : [l];
  });
  // A shape with no words is the layout's decoration (a ring, a rule, a card); a text with none is a slot left empty.
  const placeholders = [
    ...fresh.flatMap((e) => (e.type === 'text' && !labelOf(e)?.trim() ? ['(empty text)'] : [])),
    ...labels.filter((l) => l.trim() !== '' && isPlaceholder(l)),
  ];
  for (const p of pages) {
    if (p.draft.kind !== 'writing') continue;
    const lines = p.draft.markdown.split('\n').map((l) => l.replace(/^[#>*\-\s|]+/, '').trim());
    placeholders.push(...lines.filter((l) => l !== '' && isPlaceholder(l)));
  }
  const layouts = pages.flatMap((p) => (p.draft.kind === 'layout' ? [p.draft.layout] : []));
  const repeated = [...new Set(layouts.filter((l, i) => layouts.indexOf(l) !== i))];
  const listIds =
    c.kind === 'article'
      ? new Set<string>()
      : new Set(draftCatalogue(c.kind).flatMap((l) => (l.list ? [l.id] : [])));
  const lists = layouts.filter((l) => listIds.has(l)).length;
  const built = c.kind === 'article' ? pages.length : made.pageIds.length;
  return {
    id: c.id,
    rows: outline.rows.length,
    built,
    findings: fitted.findings,
    placeholders,
    repeated,
    listsOver: Math.max(0, lists - Math.max(1, Math.floor(layouts.length / 3))),
    missingNotes: c.kind === 'slide' ? pages.length - made.notes.length : 0,
    cut: labels.filter((l) => l.endsWith('…')).length,
    small: fresh.filter(
      (e) => e.type === 'text' && labelOf(e)?.trim() && drawnPx(e) < FIT_MIN_PX - 0.5,
    ).length,
    failure:
      c.kind !== 'article' && pagesOf(made.tab).length !== outline.rows.length
        ? 'pages missing'
        : null,
  };
}

/** Whether a scored case passes: every page built, nothing over its box, empty, too small, repeated or missing. */
export function casePasses(s: CaseScore): boolean {
  return (
    s.failure === null &&
    s.built === s.rows &&
    s.findings.length === 0 &&
    s.placeholders.length === 0 &&
    s.repeated.length === 0 &&
    s.listsOver === 0 &&
    s.missingNotes === 0 &&
    s.small === 0
  );
}

/** One line for a case, for the test's failure message and the record script's report. */
export function scoreLine(s: CaseScore): string {
  if (casePasses(s))
    return `${s.id}: pass (${s.built} pages${s.cut ? `, ${s.cut} cut` : ''}${s.small ? `, ${s.small} small` : ''})`;
  const why = [
    s.failure,
    s.built !== s.rows ? `${s.built} of ${s.rows} built` : null,
    s.findings.length ? `lint: ${s.findings.map((f) => f.message).join('; ')}` : null,
    s.placeholders.length ? `empty or placeholder: ${s.placeholders.length}` : null,
    s.repeated.length ? `repeated: ${s.repeated.join(', ')}` : null,
    s.listsOver ? `${s.listsOver} lists too many` : null,
    s.missingNotes ? `${s.missingNotes} slides without notes` : null,
    s.small ? `${s.small} texts too small` : null,
  ].filter(Boolean);
  return `${s.id}: FAIL ${why.join(' | ')}`;
}
