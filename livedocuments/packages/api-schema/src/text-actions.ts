// AI on selected text's wire (docs/specs/007-editor/ai-text-actions.md; blueprint "Interfaces and contracts"): the
// selected words as rich text (blocks of spans, each span's marks and link), the action and its choice, sent to
// `POST /api/text-actions`, answered with the new words in the same shape. Nothing is saved: the editor shows them as a
// suggestion and writes them only once the person accepts.

/** The api's resource for it, the segment after `/api`. */
export const TEXT_ACTIONS_PATH = 'text-actions';

/** The most characters of selected words sent (a newline between blocks counted). */
export const TEXT_ACTION_MAX_CHARS = 4000;
/** The most of the person's own prompt taken. */
export const TEXT_ACTION_PROMPT_MAX = 300;
/** The most blocks (lines, paragraphs, list items) sent. */
export const TEXT_ACTION_MAX_BLOCKS = 200;
/** The most spans sent, over all the blocks. */
export const TEXT_ACTION_MAX_SPANS = 2000;

export const TEXT_ACTION_KINDS = [
  'rewrite',
  'shorten',
  'expand',
  'fix',
  'tone',
  'translate',
  'prompt',
] as const;
export type TextActionKind = (typeof TEXT_ACTION_KINDS)[number];

export const TEXT_ACTION_TONES = ['formal', 'friendly', 'bold'] as const;
export type TextActionTone = (typeof TEXT_ACTION_TONES)[number];

/** Translate's languages, by BCP 47 base code, in the order the menu lists them (the browser's own moved first). */
export const TEXT_ACTION_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'nl', name: 'Dutch' },
  { code: 'pl', name: 'Polish' },
  { code: 'sv', name: 'Swedish' },
  { code: 'tr', name: 'Turkish' },
  { code: 'uk', name: 'Ukrainian' },
  { code: 'ar', name: 'Arabic' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'zh', name: 'Chinese (Simplified)' },
] as const;
export type TextActionLanguage = (typeof TEXT_ACTION_LANGUAGES)[number];
export type TextActionLanguageCode = TextActionLanguage['code'];

/** The inline marks the model sees and keeps. Anything else a surface holds (colour, size) never leaves the editor. */
export const AI_TEXT_MARKS = ['bold', 'italic', 'underline', 'strike', 'code'] as const;
export type AiTextMark = (typeof AI_TEXT_MARKS)[number];

/** What a block is in a list, if it is in one. */
export const AI_TEXT_LISTS = ['bullet', 'numbered', 'todo'] as const;
export type AiTextList = (typeof AI_TEXT_LISTS)[number];

/** A stretch of words with the same marks and link. A newline in `text` is a line break inside its block. */
export type AiTextSpan = { text: string; marks?: AiTextMark[]; link?: string };
/** A line of a label, a paragraph or a list item of an article. */
export type AiTextBlock = { spans: AiTextSpan[]; list?: AiTextList };

export type TextActionRequest = {
  // The open document and tab: only an Editor or a Participant of it may change its words.
  documentId: string;
  tabId: string;
  action: TextActionKind;
  // Change Tone's tone, and Translate's language: required by their action, refused on any other.
  tone?: TextActionTone;
  language?: TextActionLanguageCode;
  // The person's own instruction, for `prompt` only.
  prompt?: string;
  blocks: AiTextBlock[];
  // The room the words have (a slide's box), in characters.
  maxChars?: number;
  // The document's team, for its key.
  teamId?: string;
  // Built-in AI chosen though a key applies.
  ai?: 'built-in';
};

export type TextActionResponse = {
  blocks: AiTextBlock[];
  provider: string;
  model: string;
  // The answer is still past `maxChars` after it was asked again.
  overBudget?: boolean;
};

export const TEXT_ACTION_ERRORS = [
  'text_action_needs_account',
  'text_action_invalid',
  'text_action_forbidden',
  'text_action_unreadable',
  'text_action_links_lost',
  'text_action_unavailable',
  'text_action_built_in_limit',
  'text_action_failed',
  'ai_key_failed',
  // The person has No AI on (403): nothing ran.
  'ai_off',
  'ai_credits_used',
  'ask_by_others_limit',
] as const;
export type TextActionError = (typeof TEXT_ACTION_ERRORS)[number];

export type TextActionErrorBody = { error: TextActionError; message: string };

/** The characters of the blocks, a newline between two blocks counted. */
export function aiTextLength(blocks: readonly AiTextBlock[]): number {
  let n = Math.max(0, blocks.length - 1);
  for (const block of blocks) for (const span of block.spans) n += span.text.length;
  return n;
}

/** The blocks' words, a newline between blocks: what is compared, never what is shown. */
export function aiTextPlain(blocks: readonly AiTextBlock[]): string {
  return blocks.map((b) => b.spans.map((s) => s.text).join('')).join('\n');
}

const LINK = /^(https?:|mailto:)/i;
const ID_MAX = 200;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  list.find((x) => x === v);
const idOf = (v: unknown): string | null =>
  typeof v === 'string' && v.length > 0 && v.length <= ID_MAX ? v : null;

function readSpan(v: unknown): AiTextSpan | null {
  if (!isRecord(v) || typeof v.text !== 'string') return null;
  const span: AiTextSpan = { text: v.text };
  if (v.marks !== undefined) {
    if (!Array.isArray(v.marks)) return null;
    const marks: AiTextMark[] = [];
    for (const m of v.marks) {
      const mark = oneOf(AI_TEXT_MARKS, m);
      if (!mark) return null;
      if (!marks.includes(mark)) marks.push(mark);
    }
    if (marks.length > 0) span.marks = marks;
  }
  if (v.link !== undefined) {
    if (typeof v.link !== 'string' || v.link.length > 2000 || !LINK.test(v.link)) return null;
    span.link = v.link;
  }
  return span;
}

function readBlocks(v: unknown): AiTextBlock[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > TEXT_ACTION_MAX_BLOCKS) return null;
  const blocks: AiTextBlock[] = [];
  let spans = 0;
  for (const b of v) {
    if (!isRecord(b) || !Array.isArray(b.spans)) return null;
    spans += b.spans.length;
    if (spans > TEXT_ACTION_MAX_SPANS) return null;
    const block: AiTextBlock = { spans: [] };
    for (const s of b.spans) {
      const span = readSpan(s);
      if (!span) return null;
      block.spans.push(span);
    }
    if (b.list !== undefined) {
      const list = oneOf(AI_TEXT_LISTS, b.list);
      if (!list) return null;
      block.list = list;
    }
    blocks.push(block);
  }
  return blocks;
}

/** The request as the api takes it, or null for anything off the contract (blueprint "Interfaces and contracts"). */
export function readTextActionRequest(body: unknown): TextActionRequest | null {
  if (!isRecord(body)) return null;
  const documentId = idOf(body.documentId);
  const tabId = idOf(body.tabId);
  const action = oneOf(TEXT_ACTION_KINDS, body.action);
  const blocks = readBlocks(body.blocks);
  if (!documentId || !tabId || !action || !blocks) return null;
  const length = aiTextLength(blocks);
  if (length > TEXT_ACTION_MAX_CHARS || aiTextPlain(blocks).trim() === '') return null;
  const request: TextActionRequest = { documentId, tabId, action, blocks };
  const tone = oneOf(TEXT_ACTION_TONES, body.tone);
  if ((action === 'tone') !== (tone !== undefined) || (body.tone !== undefined && !tone))
    return null;
  if (tone) request.tone = tone;
  const codes = TEXT_ACTION_LANGUAGES.map((l) => l.code);
  const language = oneOf(codes, body.language);
  if (
    (action === 'translate') !== (language !== undefined) ||
    (body.language !== undefined && !language)
  )
    return null;
  if (language) request.language = language;
  if (action === 'prompt') {
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt || prompt.length > TEXT_ACTION_PROMPT_MAX) return null;
    request.prompt = prompt;
  } else if (body.prompt !== undefined) return null;
  if (body.maxChars !== undefined) {
    const max = body.maxChars;
    if (typeof max !== 'number' || !Number.isInteger(max) || max < 1 || max > TEXT_ACTION_MAX_CHARS)
      return null;
    request.maxChars = max;
  }
  const teamId = idOf(body.teamId);
  if (teamId) request.teamId = teamId;
  if (body.ai === 'built-in') request.ai = 'built-in';
  return request;
}
