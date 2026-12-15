// Ask AI in the footer's Tools (liveworkspace/docs/specs/020-ask/ask.md): questions asked of the open plan, and an
// answer's sources looked at. Never a question, an answer or which AI.
// Part of the metric catalogue: import from ../metric-catalogue (./features.ts re-exports these, and stacks them
// in Dialogs & Panels).

import { chart } from '../../_shared/catalogue-helpers';

export const ASK_AI_QUESTIONS = chart(
  'UI',
  'Used',
  'Ask AI Questions',
  'A question asked of the open plan in Ask AI, in Tools.',
  { types: ['AskAi'] },
);

// A home among the UI·Opened charts: ./features.ts adds its `typeIn` to the homes Other Panels Opened leaves out.
export const ASK_AI_SOURCES_OPENED = chart(
  'UI',
  'Opened',
  'Ask AI Sources Opened',
  'An answer’s Sources opened in Ask AI, or one of them followed to its place in the plan.',
  { typeIn: (t) => t === 'AskAiSources' || t === 'AskAiSource' },
);

export const ASK_AI_ANSWERS_COPIED = chart(
  'UI',
  'Used',
  'Ask AI Answers Copied',
  'An Ask AI answer copied with Copy Answer.',
  { types: ['AskAiCopy'] },
);

export const ASK_AI_SWITCHED = chart(
  'UI',
  'Changed',
  'Ask AI Switched',
  'Answer With changed in Ask AI, to built-in AI or to a key.',
  { types: ['AskAiBuiltIn', 'AskAiKey'] },
);

// Edit with AI in Tools (docs/specs/026-plan/plan-ai.md; its wire types keep the name PlanAi): asked of the open tab, its changes made,
// and a turn's changes undone. Never an instruction, a reply or which AI. Opening it (Plan·Opened·PlanAi) and a turn's
// changes made (Plan·Changed·PlanAiChange) count in the Plan charts that take every type of their event.

export const PLAN_AI_ASKED = chart(
  'Plan',
  'Used',
  'Edit with AI Turns',
  'A question or an instruction sent to Edit with AI about the open Board, Sheet, Form or Dashboard tab.',
  { types: ['PlanAi'] },
);

export const PLAN_AI_UNDONE = chart(
  'Plan',
  'Undone',
  'Edit with AI Changes Undone',
  'An Edit with AI turn’s changes taken back with the Undo under its answer.',
  { types: ['PlanAiChange'], rising: 'neutral' },
);

export const PLAN_AI_RAN = chart(
  'Plan',
  'Ran',
  'Edit with AI Asks',
  'The api asking the model for an Edit with AI turn (a reply that did not read is asked once more).',
  { types: ['PlanAi'], rising: 'neutral' },
);

// Add from Photo, a column's camera button (docs/specs/026-plan/card-from-photo.md "Telemetry"): a photo sent to be
// read, a card added from the review, a read closed with no card, suggestions unticked or changed, and the api's asks.
// Never the photo, a suggestion or which AI. Opening it (Plan·Opened·CardFromPhoto) counts in the Plan charts that take
// every type of their event.

export const CARD_FROM_PHOTO_READ = chart(
  'Plan',
  'Used',
  'Photos Read for Cards',
  'A photo sent from Add from Photo for AI to suggest a card.',
  { types: ['CardFromPhoto'] },
);

export const CARD_FROM_PHOTO_ADDED = chart(
  'Plan',
  'Created',
  'Cards Added from Photos',
  'A card added from Add from Photo’s review, with or without its suggestions.',
  { types: ['CardFromPhoto'] },
);

export const CARD_FROM_PHOTO_CLOSED = chart(
  'Plan',
  'Closed',
  'Photo Reads Left Unused',
  'Add from Photo closed after a photo was read, with no card added from it.',
  { types: ['CardFromPhoto'], rising: 'bad' },
);

export const CARD_FROM_PHOTO_CLEARED = chart(
  'Plan',
  'Cleared',
  'Photo Suggestions Corrected',
  'A card added from a photo after unticking or changing at least one of the AI’s suggestions.',
  { types: ['CardFromPhotoSuggestion'], rising: 'neutral' },
);

export const CARD_FROM_PHOTO_RAN = chart(
  'Plan',
  'Ran',
  'Photo Reads Asked',
  'The api asking the model to read a photo for a card (a reply that did not read is asked once more).',
  { types: ['CardFromPhoto'], rising: 'neutral' },
);

// Ask AI's, Plan AI's and Add from Photo's charts, in the order the Dialogs & Panels stack shows them (./features.ts).
export const AI_PANEL_CHARTS = [
  ASK_AI_QUESTIONS,
  ASK_AI_SOURCES_OPENED,
  ASK_AI_ANSWERS_COPIED,
  ASK_AI_SWITCHED,
  PLAN_AI_ASKED,
  PLAN_AI_UNDONE,
  PLAN_AI_RAN,
  CARD_FROM_PHOTO_READ,
  CARD_FROM_PHOTO_ADDED,
  CARD_FROM_PHOTO_CLOSED,
  CARD_FROM_PHOTO_CLEARED,
  CARD_FROM_PHOTO_RAN,
] as const;
