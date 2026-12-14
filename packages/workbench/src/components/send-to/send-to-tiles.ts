// Send To's four tiles and what puts each out of reach (liveworkspace/docs/specs/004-index/send-to.md "The dialog",
// "When a tile is out of reach"): in the spec's order, the first reason that holds is the tile's line. Pure, so every
// reason is tested without a dialog.
import type { AppName } from '@liveworkspace/sites';

export type SendToTileId = 'plan' | 'knowledge' | 'slides' | 'infographic';

export const SEND_TO_TILE_IDS: readonly SendToTileId[] = [
  'plan',
  'knowledge',
  'slides',
  'infographic',
];

export type SendToState = {
  // The editor's app, for "Not offered in <app> yet".
  app: AppName;
  signedIn: boolean;
  offline: boolean;
  // Something selected has words to make a card from (or the app's own Send to Plan takes it).
  planWords: boolean;
  // The app captures a selection for Send to Knowledge Base, and its host offers it.
  knowledge: boolean;
  // The outline holds something for AI to draft from.
  draftWords: boolean;
};

export type SendToTile = {
  id: SendToTileId;
  name: string;
  // What it does, or, when out of reach, why.
  line: string;
  available: boolean;
};

const NAMES: Record<SendToTileId, string> = {
  plan: 'Plan',
  knowledge: 'Knowledge Base',
  slides: 'Slide Deck',
  infographic: 'Infographic',
};

const LINES: Record<SendToTileId, string> = {
  plan: 'Make cards from these in liveplanner',
  knowledge: 'Write these up on a knowledgebase page',
  slides: 'AI drafts a new deck from these',
  infographic: 'AI drafts a new infographic from these',
};

export const SEND_TO_WHY = {
  // Offline: an item kept only in this browser (the apps' Offline), not a lost connection.
  offline: 'Saved only in this browser. Sync it to send these.',
  signedOut: 'Sign in to send these to another app.',
  planWords: 'Nothing selected has words to make a card from.',
  knowledge: (app: AppName) => `Not offered in ${app} yet.`,
  draftWords: 'Nothing selected has words for AI to draft from.',
} as const;

/** Why this tile is out of reach now, or null when it may be used. */
export function sendToWhy(id: SendToTileId, state: SendToState): string | null {
  if (state.offline) return SEND_TO_WHY.offline;
  if (!state.signedIn) return SEND_TO_WHY.signedOut;
  if (id === 'plan') return state.planWords ? null : SEND_TO_WHY.planWords;
  if (id === 'knowledge') return state.knowledge ? null : SEND_TO_WHY.knowledge(state.app);
  return state.draftWords ? null : SEND_TO_WHY.draftWords;
}

/** The four tiles as the dialog draws them. */
export const sendToTiles = (state: SendToState): SendToTile[] =>
  SEND_TO_TILE_IDS.map((id) => {
    const why = sendToWhy(id, state);
    return { id, name: NAMES[id], line: why ?? LINES[id], available: why === null };
  });
