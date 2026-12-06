// What the side panel and the background say to each other over the Ask port (extension.md "Side panel" "Ask"): the
// question with the page as context and the conversation so far, then the answer in pieces, the sources it named, and
// done, or one error.
import type { AppName } from '@liveworkspace/sites';

/** What Ask is told about the page the person is on: its title and link, and the text they picked or the page's. */
export type AskContext = { title: string; url: string; text: string; selection: boolean };

/** One earlier turn: what was asked and the answer's text. */
export type AskHistoryTurn = { question: string; answer: string };

/** The panel's question. */
export type AskQuestion = {
  question: string;
  context?: AskContext | null;
  history?: AskHistoryTurn[];
};

/** A source the answer cites: an item opens it; This Page (no item) is only named. */
export type AskSourceChip = {
  title: string;
  url: string | null;
  app: AppName | null;
  itemId: string | null;
};

export type AskReply =
  | { type: 'delta'; text: string }
  | { type: 'sources'; sources: AskSourceChip[] }
  | { type: 'done' }
  | { type: 'error'; message: string };
