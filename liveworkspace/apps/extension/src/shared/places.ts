// Where a capture, a clip or a drop can go (extension.md "Capture", "Side panel"), and what goes there.
import type { AppName } from '@liveworkspace/sites';

/** The kind of place: a card in a plan, a section on a knowledgebase page, a picture on a design, a node on a
 *  diagram, a quote in a doc. */
export type PlaceKind = 'card' | 'knowledge' | 'design' | 'diagram' | 'doc';

export const PLACE_APPS: Record<PlaceKind, AppName> = {
  card: 'liveplanner',
  knowledge: 'liveknowledge',
  design: 'livedesign',
  diagram: 'livediagram',
  doc: 'livedocuments',
};

/** One place the person can pick: an item, and where in it (a plan's board and column, a knowledgebase's page). */
export type Place = {
  kind: PlaceKind;
  itemId: string;
  title: string;
  /** Where in the item, by id (a page, a board), when the kind needs one. */
  part: string | null;
  /** That part's name, for "Q1 Launch Plan › To do". */
  partName: string | null;
};

/** What is being sent: always the page's title and link; a quote, a note, a summary and a picture when there are. */
export type SendPayload = {
  title: string;
  url: string;
  quote?: string | null;
  note?: string | null;
  summary?: string | null;
  image?: { dataUrl: string; width: number; height: number } | null;
};

export type SendResult = {
  /** Where it landed, to open. */
  link: string;
  /** "Q1 Launch Plan › To do", for the toast. */
  label: string;
  /** What Undo takes back; null when the place can't take it back. */
  undo: unknown;
};
