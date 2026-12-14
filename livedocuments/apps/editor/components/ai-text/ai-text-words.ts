// AI on selected text's words and choices (docs/specs/007-editor/ai-text-actions.md "The menu", "The suggestion",
// "When it cannot", "Telemetry"): every string the button, the menu and the card say, the menu's rows, and the event
// an accepted suggestion sends. Fixed words only: never the model's.
import {
  TEXT_ACTION_LANGUAGES,
  type TextActionKind,
  type TextActionLanguage,
  type TextActionLanguageCode,
  type TextActionTone,
} from '@livedocuments/api-schema';

/** What the person chose: an action, with its tone, language or prompt. */
export type AiTextChoice = {
  action: TextActionKind;
  tone?: TextActionTone;
  language?: TextActionLanguageCode;
  prompt?: string;
};

export const AI_TEXT_WORDS = {
  button: 'AI',
  buttonHint: 'Rewrite, shorten, expand, fix or translate the selected words.',
  signInBadge: 'Sign In',
  signIn: 'Sign in to use AI on your writing.',
  promptLabel: 'Tell AI what to do',
  promptPlaceholder: 'Tell AI what to do…',
  send: 'Send',
  back: 'Back',
  changeTone: 'Change Tone',
  translate: 'Translate',
  working: 'Writing…',
  cancel: 'Cancel',
  title: 'AI Suggestion',
  accept: 'Accept',
  discard: 'Discard',
  tryAgain: 'Try Again',
  showOriginal: 'Show Original',
  inPlace: 'Shown in place of the selected words.',
  overflow: 'A little long for its box',
  failed: 'That didn’t work. Check your connection and try again.',
  changed: 'The text changed while AI was writing. Try again.',
  held: (name: string) => `${name} is writing here. Try again when they have finished.`,
  heldSomeone: 'Someone is writing here. Try again when they have finished.',
} as const;

/** The menu's plain rows, in order. */
export const AI_TEXT_ROWS: readonly { action: TextActionKind; label: string }[] = [
  { action: 'rewrite', label: 'Rewrite' },
  { action: 'shorten', label: 'Shorten' },
  { action: 'expand', label: 'Expand' },
  { action: 'fix', label: 'Fix Spelling and Grammar' },
];

export const AI_TEXT_TONES: readonly { tone: TextActionTone; label: string; hint: string }[] = [
  { tone: 'formal', label: 'Formal', hint: 'Polished and professional' },
  { tone: 'friendly', label: 'Friendly', hint: 'Warm and conversational' },
  { tone: 'bold', label: 'Bold', hint: 'Confident and direct' },
];

/** Translate's languages, the browser's own first when it is one of them. */
export function languagesFor(
  browser: readonly string[] | undefined,
): readonly TextActionLanguage[] {
  const base = (browser?.[0] ?? '').toLowerCase().split('-')[0];
  const own = TEXT_ACTION_LANGUAGES.find((l) => l.code === base);
  return own ? [own, ...TEXT_ACTION_LANGUAGES.filter((l) => l !== own)] : TEXT_ACTION_LANGUAGES;
}

/** The card's name for what was asked. */
export function choiceLabel(choice: AiTextChoice): string {
  switch (choice.action) {
    case 'tone':
      return `${AI_TEXT_WORDS.changeTone}: ${AI_TEXT_TONES.find((t) => t.tone === choice.tone)?.label ?? ''}`;
    case 'translate':
      return `${AI_TEXT_WORDS.translate}: ${TEXT_ACTION_LANGUAGES.find((l) => l.code === choice.language)?.name ?? ''}`;
    case 'prompt':
      return 'Your Request';
    default:
      return AI_TEXT_ROWS.find((r) => r.action === choice.action)?.label ?? '';
  }
}

/** The event an accepted suggestion sends (`Element · Changed · <type>`): the action only. */
export const AI_TEXT_ACCEPT_EVENT: Record<TextActionKind, string> = {
  rewrite: 'AiTextRewrite',
  shorten: 'AiTextShorten',
  expand: 'AiTextExpand',
  fix: 'AiTextFix',
  tone: 'AiTextTone',
  translate: 'AiTextTranslate',
  prompt: 'AiTextPrompt',
};
