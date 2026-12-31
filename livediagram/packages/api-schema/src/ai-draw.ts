// Draw with AI on the wire (docs/specs/024-agents/ai-drawing.md; blueprint ai-drawing.md "The wire"): what the editor
// sends `POST /api/documents/:id/tabs/:tabId/ai-draw` (plan) and `.../ai-draw/apply` (write), what each answers, the
// bounds, every refusal's fixed words and the Changes box's lines. Pure: shared by the api and the editor.
import { isBoxed, type Element } from '@livediagram/document';
import type { ChangesetBase, ChangesetCounts } from './changesets';
import type { LintReport } from './lint';

/** The longest prompt: Ask's question cap. */
export const AI_DRAW_PROMPT_MAX = 1000;
/** The earlier turns sent, and each one's summary and refs cut to. */
export const AI_DRAW_TURNS_MAX = 4;
export const AI_DRAW_TURN_REFS_MAX = 60;
/** Tokens of the tab's outline the AI reads. */
export const AI_DRAW_VIEW_BUDGET = 6000;
/** A tab past this many elements is too big to edit safely at once. */
export const AI_DRAW_TAB_MAX_ELEMENTS = 600;
/** The most selected elements a request names. */
export const AI_DRAW_SELECTION_MAX = 300;
/** Asks one turn may make: the first and up to two more, each told what was wrong with the answer before. */
export const AI_DRAW_ASKS_MAX = 3;
/** A change touching this many elements or more is previewed; fewer is written at once. */
export const AI_DRAW_PREVIEW_MIN_CHANGES = 8;
/** An edit removing this share of a tab of AI_DRAW_REDRAW_MIN_ELEMENTS or more is a redraw. */
export const AI_DRAW_REDRAW_SHARE = 0.5;
export const AI_DRAW_REDRAW_MIN_ELEMENTS = 4;
/** An edit's new boxes the plan tries on each side of the element each joins, when they fail the gate. */
export const AI_DRAW_REPLACE_BOXES_MAX = 2;
/** The gap a create keeps from what the tab already holds. */
export const AI_DRAW_PLACE_GAP_PX = 120;
/** What the model may write on a key (built-in AI keeps its own 2,000). */
export const AI_DRAW_MAX_TOKENS = 8000;
/** How long one ask may take on built-in AI (a key's model gets the keyed wait). */
export const AI_DRAW_BUILT_IN_TIMEOUT_MS = 30_000;
/** The request body's bound. */
export const AI_DRAW_BODY_MAX = 32 * 1024;
/** The longest words a reply shows. */
export const AI_DRAW_REPLY_MAX = 600;
/** The longest title a create names the canvas and tab with (docs/specs/024-agents/ai-drawing.md "Naming"). */
export const AI_DRAW_TITLE_MAX = 40;
/** The Changes box's lines before "and n more changes". */
export const AI_DRAW_LINES_MAX = 12;
/** The agent's name a written draft is credited to, beside the person. */
export const AI_DRAW_AGENT_NAME = 'livediagram AI';
/** The token id of a person's AI: never an API token's, which are `tok_…`. */
export const aiDrawTokenId = (accountId: string): string => `ai:${accountId}`;
/** The presence status line while a turn draws: fixed words, never the prompt. */
export const AI_DRAW_PRESENCE_STATUS = 'Drawing with AI';

/** One earlier turn, as sent: its prompt, what it did and the refs it added or changed. */
export type AiDrawTurn = { prompt: string; summary: string; refs?: string[] };

export type AiDrawRequest = {
  prompt: string;
  /** The person's selection on the tab (element ids), the edit's scope; empty for the whole tab. */
  selection?: string[];
  turns?: AiDrawTurn[];
  // The team the page says it is in. It never picks a key: the api reads the space from the item's own record.
  teamId?: string;
  ai?: 'built-in';
};

/** A planned change, not yet written: what apply sends back, and what the preview draws. */
export type AiDrawDraft = {
  mode: 'create' | 'edit';
  /** The operations in their JSON form, as the changeset route takes them. */
  operations: unknown[];
  base: ChangesetBase;
  summary: string;
  reply: string;
  counts: ChangesetCounts;
  /** Elements the change adds or changes, for the preview's outlines and Show. */
  touched: string[];
  /** The Changes box's lines. */
  lines: string[];
  /** The tab as the change would leave it: what the preview draws. */
  preview: Element[];
  /** Whether it waits as a preview (a create, or AI_DRAW_PREVIEW_MIN_CHANGES or more elements). */
  large: boolean;
  /** The result's lint, for the turn's "checked" line. */
  lint: Pick<LintReport, 'counts' | 'measures'>;
  /** A create's short name for what it drew: what names a still-default canvas and tab once written. */
  title?: string;
};

/** A plan's answer: a draft, or (`draft` null) the AI's words when there was nothing to change. */
export type AiDrawResponse =
  { draft: AiDrawDraft; provider: string } | { draft: null; reply: string; provider: string };

/** What apply sends: the draft's operations, base and summary. */
export type AiDrawApplyRequest = Pick<AiDrawDraft, 'operations' | 'base' | 'summary'>;

export const AI_DRAW_ERRORS = [
  'ai_draw_needs_account',
  'ai_draw_invalid',
  'ai_draw_forbidden',
  'ai_draw_too_big',
  'ai_draw_unavailable',
  'ai_draw_built_in_limit',
  'ai_draw_failed',
  'ai_draw_unreadable',
  'ai_draw_unclean',
  'ai_draw_redraw',
  'ai_draw_conflict',
  'ai_draw_held',
  'ai_key_failed',
  // The person has No AI on (liveworkspace ai-keys.md "No AI"): 403, and nothing ran.
  'ai_off',
  'ai_credits_used',
  'ask_by_others_limit',
] as const;
export type AiDrawError = (typeof AI_DRAW_ERRORS)[number];

/** Every refusal's fixed words (docs/specs/024-agents/ai-drawing.md "Refusals"). */
export const AI_DRAW_WORDS = {
  needsAccount: 'Sign in to draw with AI.',
  forbidden: 'Only an Editor can draw with AI on this canvas.',
  empty: 'Say what to draw or change.',
  tooLong: `That’s more than ${AI_DRAW_PROMPT_MAX.toLocaleString('en')} characters.`,
  invalid: 'That couldn’t be read. Try again.',
  tooBig: 'This tab is too big for AI to work on at once. Select part of it and try again.',
  notSetUp: 'AI isn’t set up here.',
  failed: 'The AI couldn’t answer just now. Try again in a moment.',
  unreadable: 'AI’s answer couldn’t be used. Try saying it another way.',
  unclean: 'AI couldn’t draw that cleanly, so nothing was changed. Try saying it another way.',
  redraw:
    'AI tried to redraw the tab instead of changing it, so nothing was changed. Try asking for the change itself.',
  conflict: 'The canvas changed while AI was drawing, so nothing was changed. Try again.',
  held: 'Someone is working on part of this, so nothing was changed. Try again in a moment.',
  offline: 'That didn’t work. Check your connection and try again.',
  nothing: 'AI found nothing to change.',
  offlineCanvas: 'Draw with AI works on canvases saved to the cloud.',
  undoFailed: 'Undo didn’t work. Check your connection and try again.',
} as const;

/** "Added Square “Retry”": an element's kind and label, for a Changes line. */
export function aiDrawElementName(kind: string, label: string | null): string {
  const word = kind.charAt(0).toUpperCase() + kind.slice(1).replace(/-/g, ' ');
  return label ? `${word} “${label}”` : word;
}

/** The Changes box's lines, cut to AI_DRAW_LINES_MAX with "and n more changes" last. */
export function aiDrawLinesCut(lines: readonly string[]): string[] {
  if (lines.length <= AI_DRAW_LINES_MAX) return [...lines];
  const kept = lines.slice(0, AI_DRAW_LINES_MAX - 1);
  const more = lines.length - kept.length;
  return [...kept, `and ${more} more change${more === 1 ? '' : 's'}`];
}

/** The selected empty frame or lane a create draws into: one selected, holding no box. Null otherwise. */
export function aiDrawEmptyFrame(
  elements: readonly Element[],
  selection: readonly string[],
): Element | null {
  if (selection.length !== 1) return null;
  const frame = elements.find((el) => el.id === selection[0]);
  if (
    !frame ||
    frame.type !== 'shape' ||
    (frame.shape !== 'frame' && frame.shape !== 'lane') ||
    !isBoxed(frame)
  )
    return null;
  const holds = elements.some((el) => {
    if (el.id === frame.id || !isBoxed(el)) return false;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    return (
      cx > frame.x && cx < frame.x + frame.width && cy > frame.y && cy < frame.y + frame.height
    );
  });
  return holds ? null : frame;
}
