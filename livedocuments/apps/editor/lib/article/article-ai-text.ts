// AI on selected text in an article (docs/specs/007-editor/ai-text-actions.md; blueprint "Behaviour and state",
// "Article"): the selection's words read as AI text, and the answer written in their place as one transaction. Only
// paragraphs and list items are read: a selection reaching a table, a code block, a zone, a divider, a page break or
// a footnote is refused. Each block keeps its node and attributes, each span what the model never sees (colour,
// highlight, sup, sub, a margin note's mark). Written back as an open slice, so the first and last blocks of the answer
// join the blocks the selection starts and ends in, and those keep their own style.
import { Fragment, Slice, type Mark, type Node as PMNode } from 'prosemirror-model';
import { TextSelection, type Command, type EditorState } from 'prosemirror-state';
import { TEXT_ACTION_MAX_CHARS, type AiTextList, type AiTextMark } from '@livedocuments/api-schema';
import type { KeptBlock, KeptSpan } from '../ai-text/ai-text-keep';
import { articleSchema, listAttr } from './article-schema';

export const ARTICLE_AI_WORDS = {
  nothing: 'Select some words first',
  notText: 'Select words in paragraphs, headings or lists',
  tooLong: `Select up to ${TEXT_ACTION_MAX_CHARS.toLocaleString('en')} characters`,
} as const;

/** What AI acts on: the range, its words as they read now, and as AI text. */
export type ArticleAiPick = {
  from: number;
  to: number;
  text: string;
  blocks: KeptBlock[];
};

const S = articleSchema;
const MARK_NAMES: Partial<Record<string, AiTextMark>> = {
  bold: 'bold',
  italic: 'italic',
  underline: 'underline',
  strike: 'strike',
  code: 'code',
};

/** The words between two positions as they read, a newline between blocks and for a line break. */
export const articleTextBetween = (doc: PMNode, from: number, to: number): string =>
  doc.textBetween(from, to, '\n', '\n');

function spanOf(text: string, marks: readonly Mark[]): KeptSpan {
  const span: KeptSpan = { text };
  const own: AiTextMark[] = [];
  const keep: Record<string, unknown> = {};
  for (const mark of marks) {
    const name = mark.type.name;
    const as = MARK_NAMES[name];
    if (as) own.push(as);
    else if (name === 'link') span.link = String(mark.attrs.href);
    else if (name === 'color' || name === 'highlight') keep[name] = mark.attrs.color;
    else if (name === 'sup' || name === 'sub') keep[name] = true;
    else if (name === 'note') {
      const attrs = mark.attrs as { id: unknown; kind: unknown };
      keep.note = { id: attrs.id, kind: attrs.kind };
    }
  }
  if (own.length) span.marks = own;
  if (Object.keys(keep).length) span.keep = keep;
  return span;
}

/** The selection as AI text, or why it cannot be. */
export function articleAiPick(state: EditorState): ArticleAiPick | { why: string } {
  const { selection, doc } = state;
  if (!(selection instanceof TextSelection) || selection.empty)
    return { why: ARTICLE_AI_WORDS.nothing };
  const { from, to } = selection;
  const blocks: KeptBlock[] = [];
  let why: string | null = null;
  doc.forEach((node, offset) => {
    if (why) return;
    const start = offset + 1;
    const end = offset + node.nodeSize - 1;
    if (end < from || offset >= to) return;
    if (node.type !== S.nodes.paragraph && node.type !== S.nodes.list_item) {
      why = ARTICLE_AI_WORDS.notText;
      return;
    }
    const a = Math.max(from, start) - start;
    const b = Math.min(to, end) - start;
    if (b <= a) return;
    const spans: KeptSpan[] = [];
    node.content.cut(a, b).forEach((child) => {
      if (child.isText) spans.push(spanOf(child.text ?? '', child.marks));
      else if (child.type === S.nodes.hard_break) spans.push({ text: '\n' });
      else why = ARTICLE_AI_WORDS.notText;
    });
    const block: KeptBlock = { spans, keep: { type: node.type.name, attrs: { ...node.attrs } } };
    const list = node.type === S.nodes.list_item ? listAttr(node.attrs) : undefined;
    if (list) block.list = list;
    blocks.push(block);
  });
  if (why) return { why };
  const text = articleTextBetween(doc, from, to);
  if (!text.trim()) return { why: ARTICLE_AI_WORDS.nothing };
  if (text.length > TEXT_ACTION_MAX_CHARS) return { why: ARTICLE_AI_WORDS.tooLong };
  return { from, to, text, blocks };
}

function marksOf(span: KeptSpan): Mark[] {
  const marks: Mark[] = [];
  for (const m of span.marks ?? []) marks.push(S.marks[m].create());
  if (span.link) marks.push(S.marks.link.create({ href: span.link }));
  const keep = span.keep ?? {};
  if (typeof keep.color === 'string') marks.push(S.marks.color.create({ color: keep.color }));
  if (typeof keep.highlight === 'string')
    marks.push(S.marks.highlight.create({ color: keep.highlight }));
  if (keep.sup === true) marks.push(S.marks.sup.create());
  else if (keep.sub === true) marks.push(S.marks.sub.create());
  const note = keep.note as { id?: unknown; kind?: unknown } | undefined;
  if (note && typeof note.id === 'string')
    marks.push(
      S.marks.note.create({ id: note.id, kind: note.kind === 'action' ? 'action' : 'comment' }),
    );
  return sortMarks(marks);
}

// Marks in the schema's own order, so equal marks compare equal.
const sortMarks = (marks: Mark[]): Mark[] => {
  let set: readonly Mark[] = [];
  for (const mark of marks) set = mark.addToSet(set);
  return [...set];
};

function inlineOf(block: KeptBlock): PMNode[] {
  const out: PMNode[] = [];
  for (const span of block.spans) {
    const marks = marksOf(span);
    span.text.split('\n').forEach((part, i) => {
      if (i > 0) out.push(S.nodes.hard_break.create());
      if (part) out.push(S.text(part, marks));
    });
  }
  return out;
}

/** One answered block as a node: a list item when it is in a list, else a paragraph, each with the attributes kept
 *  in its place where they are its kind's. */
function blockNode(block: KeptBlock): PMNode {
  const kept = block.keep as { type?: string; attrs?: Record<string, unknown> } | undefined;
  const list: AiTextList | undefined = block.list;
  if (list) {
    const attrs = kept?.type === 'list_item' ? { ...kept.attrs, list } : { list };
    return S.nodes.list_item.create(attrs, inlineOf(block));
  }
  const attrs = kept?.type === 'paragraph' ? kept.attrs : { style: 'body' };
  return S.nodes.paragraph.create(attrs, inlineOf(block));
}

/**
 * The command that writes the answer over the picked range, the new words left selected: false (nothing done) when
 * the range no longer reads as it did.
 */
export function articleAiReplace(
  pick: Omit<ArticleAiPick, 'blocks'>,
  blocks: KeptBlock[],
): Command {
  return (state, dispatch) => {
    const { from, to, text } = pick;
    if (to > state.doc.content.size || articleTextBetween(state.doc, from, to) !== text)
      return false;
    if (!dispatch) return true;
    const slice = new Slice(Fragment.from(blocks.map(blockNode)), 1, 1);
    const tr = state.tr.replaceRange(from, to, slice);
    const end = tr.mapping.map(to, 1);
    tr.setSelection(TextSelection.create(tr.doc, Math.min(from, end), end));
    dispatch(tr.scrollIntoView());
    return true;
  };
}
