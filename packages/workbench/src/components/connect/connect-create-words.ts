// The Connect File wizard's words (liveworkspace/docs/specs/004-index/connected-tabs.md "The Connect File wizard", Work
// Tracker 1814), kept apart from the components so each line is pinned by a test and every app says the same thing.
import { ownSpaceName } from '@liveworkspace/ui/own-space';
import {
  BESIDE_KINDS,
  BESIDE_SUGGESTED,
  IndexError,
  type App,
  type BesideKind,
  type BesideKindId,
  type BesideOffer,
  type Level,
} from '@liveworkspace/index-client';
import { LEVEL_TITLES, appName } from './connect-words';

export const DOORS_TITLE = 'Connect File';
export const CREATE_TITLE = 'Create Something New';
export const CONNECT_TITLE = 'Connect an Existing File';

/** The first step's line, under Connect File. */
export const doorsLine = (hostTitle: string | undefined): string =>
  hostTitle
    ? `Make something new beside ${hostTitle}, or connect a file you have.`
    : 'Make something new, or connect a file you have.';

// The kinds the create door names, in this order, the host's own kind left out so a site never offers "a site"
// first beside itself. Four of them, then "or more": the gallery holds the rest (BESIDE_KINDS).
const DOOR_KINDS = ['deck', 'diagram', 'design', 'site', 'plan'] as const;

export function createDoorLine(hostKind: string): string {
  const kinds = DOOR_KINDS.filter((k) => k !== hostKind.toLowerCase()).slice(0, 4);
  return `A ${kinds.join(', ')} or more, made beside this ${hostKind} and connected in one go.`;
}
export const CONNECT_DOOR_LINE =
  'Pick from your recent files across every app, or find one by name.';

/** The doors step's explainer (Work Tracker 1840): its heading, and its three points, each true to the spec. */
export const EXPLAINER_HEADING = 'What connecting does';

export type ConnectingPoint = { id: 'tab' | 'role' | 'own'; title: string; line: string };

export const connectingPoints = (hostKind: string): readonly ConnectingPoint[] => [
  {
    id: 'tab',
    title: 'Opens as a tab here',
    line: "With its app's logo and name. Turn on both ways for a tab back.",
  },
  {
    id: 'role',
    title: 'At the role you pick',
    line: `Anyone who can open this ${hostKind} can open it, at the role you pick.`,
  },
  {
    id: 'own',
    title: 'Still its own file',
    line: 'Removing the tab never touches it, and its Share lists the link.',
  },
];

/** The gallery's line: where the new file lands, said before anything is picked. */
export const galleryLine = (hostManaged: boolean): string =>
  hostManaged
    ? 'Made where this file is, and connected as a tab here.'
    : `Made in ${ownSpaceName()} and connected as a tab here.`;

/** The kind suggested first: a template's offer's own, else the one most likely wanted beside the host's app. */
export function suggestedKind(
  hostApp: App | undefined,
  offer: BesideOffer | undefined,
): BesideKind {
  if (offer) {
    const offered = Object.values(BESIDE_KINDS).find((k) => k.app === offer.app);
    if (offered) return offered;
  }
  return BESIDE_KINDS[BESIDE_SUGGESTED[hostApp ?? 'liveplanner']];
}

/** The template a kind starts on: the offer's, when it offers this kind, else the kind's plainest. */
export function startingTemplate(kind: BesideKind, offer: BesideOffer | undefined): string {
  if (offer && offer.app === kind.app && kind.templates.some((t) => t.id === offer.template))
    return offer.template;
  return kind.templates[0]!.id;
}

/** "Suggested for this plan": the gallery's first heading. */
export const suggestedHeading = (hostKind: string): string => `Suggested for this ${hostKind}`;

/** The suggestion's longer line: why it comes first. */
export function suggestionLine(kind: BesideKind, hostKind: string): string {
  return `${kind.hint}. Often made beside a ${hostKind}.`;
}

export const nameStepTitle = (kind: BesideKind): string => `New ${kind.label}`;
export const nameStepLine = (kind: BesideKind): string =>
  `${appName(kind.app)} · from a template or blank`;

/** Where the new file lands, said on the name step before Create is pressed. */
export function placeLine(hostManaged: boolean, hostTitle: string | undefined): string {
  if (!hostManaged) return `Made in ${ownSpaceName()}`;
  return hostTitle
    ? `Made in the same place as ${hostTitle}`
    : 'Made in the same place as this file';
}

/** The note above the name when the person reaches the host only through a link. */
export function linkNote(
  kind: BesideKind,
  hostTitle: string | undefined,
): {
  title: string;
  line: string;
} {
  const host = hostTitle || 'this file';
  return {
    title: `You reach ${host} through a link`,
    line: `So this ${kind.noun.toLowerCase()} is made in ${ownSpaceName()}. ${host} still gets its tab.`,
  };
}

/** Tab Options' folded summary: "Editor · Both ways". */
export const tabOptionsSummary = (level: Level, both: boolean): string =>
  `${LEVEL_TITLES[level]} · ${both ? 'Both ways' : 'One way'}`;

export const createButton = (kind: BesideKind): string => `Create ${kind.label}`;

/** The making checklist, its three lines in order. */
export function makingSteps(kind: BesideKind, name: string): readonly [string, string, string] {
  return [`Making ${name} in ${appName(kind.app)}`, 'Connecting it as a tab here', 'Opening it'];
}

/** A failure on the name step, in words: what went wrong, and that nothing is left behind. */
export function createErrorWords(error: unknown, kind: BesideKind, hostKind: string): string {
  const noun = kind.noun.toLowerCase();
  const code = error instanceof IndexError ? error.code : null;
  switch (code) {
    case 'connection_limit':
      return `This ${hostKind} has as many connected tabs as it can hold. Nothing was made.`;
    case 'rate_limited':
      return 'Too many new files just now. Wait a moment and try again.';
    case 'forbidden':
      return `You can no longer add tabs to this ${hostKind}. Nothing was made.`;
    case 'sign_in_required':
      return `Sign in to make a ${noun} beside it.`;
    default:
      return `The ${noun} could not be made just now. Nothing was saved and no tab was added. Try again.`;
  }
}

/** The kind's name as its tile is read: "Slide Deck, livedocuments". */
export const kindAccessibleName = (kind: BesideKind): string =>
  `${kind.label}, ${appName(kind.app)}`;

export type { BesideKindId };
