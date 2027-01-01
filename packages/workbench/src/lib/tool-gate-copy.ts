// Every word of the two shared gate screens (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md):
// Sync This <Item> and Sign In to Continue, the same in every app and for every tool (Thomas, 2026-12-18: one Sync
// screen and one Sign In screen everywhere, split advert). The one source of these words; no app keeps a copy.
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';

export type GateKind = 'sync' | 'sign_in';

export type GateBenefit = { title: string; body: string };

export type GateCopy = {
  /** After the tool's name, on the brand panel: "needs this canvas synced first." */
  asked: string;
  title: string;
  lead: string;
  cta: string;
  busy: string;
  footnote: string;
  benefits: readonly GateBenefit[];
};

// The item's word inside a sentence: lower case, but livehuddle's Space keeps its capital everywhere.
export const inSentence = (noun: string): string => (noun === 'Space' ? noun : noun.toLowerCase());

// What each app's AI does for a signed-in person, for the Sign In screen's first benefit.
const AI_BENEFIT: Record<AppName, { title: string; body: (item: string) => string }> = {
  livediagram: {
    title: 'AI That Draws for You',
    body: (item) => `Draw with AI and Ask AI on every ${item}.`,
  },
  liveplanner: {
    title: 'AI That Plans with You',
    body: (item) => `Plan AI and Ask AI on every ${item}.`,
  },
  livedesign: {
    title: 'AI That Builds with You',
    body: (item) => `Model AI and Ask AI on every ${item}.`,
  },
  livedocuments: {
    title: 'AI That Writes with You',
    body: (item) => `Describe a slide or a page, and Ask AI on every ${item}.`,
  },
  livehuddle: {
    title: 'Ask AI',
    body: (item) => `Ask AI and the AI tools on every ${item}.`,
  },
  liveknowledge: {
    title: 'Ask AI',
    body: (item) => `Ask AI and the AI tools on every ${item}.`,
  },
  livesites: {
    title: 'AI That Builds with You',
    body: (item) => `Describe a section or a page, and Ask AI on every ${item}.`,
  },
  // livemanage has no AI of its own: a person's assistant reads it only over MCP, when they connect one.
  livemanage: {
    title: 'Your Own Assistant',
    body: (item) => `Connect one over MCP to read and write a ${item}, only when you ask it to.`,
  },
};

const SYNC_BENEFITS: readonly GateBenefit[] = [
  { title: 'Share a Link', body: 'Send a link to view, comment or edit.' },
  { title: 'Edit Together Live', body: "See everyone's cursors and changes as they happen." },
  { title: 'On Every Device', body: 'Open it anywhere you sign in, not just here.' },
  { title: 'Never Lose a Version', body: 'History and snapshots take you back any time.' },
];

function signInBenefits(app: AppName, ai: boolean): readonly GateBenefit[] {
  const { noun, nouns } = APP_ITEMS[app];
  const aiBenefit = AI_BENEFIT[app];
  return [
    ...(ai ? [{ title: aiBenefit.title, body: aiBenefit.body(inSentence(noun)) }] : []),
    {
      title: 'Your Work Everywhere',
      body: `Your ${inSentence(nouns)} follow you to every device.`,
    },
    { title: 'Share and Work Together', body: 'Invite people to view, comment or edit live.' },
    // livehuddle has no walkthroughs: its Snapshots take their place.
    app === 'livehuddle'
      ? { title: 'History and Snapshots', body: 'Go back to any version, or keep a snapshot.' }
      : {
          title: 'History and Walkthroughs',
          body: 'Go back to any version, or record a walkthrough.',
        },
  ];
}

/** The screen's words for `kind` in `app`. `ai`: whether AI may be advertised (not while No AI is on). */
export function gateCopy(kind: GateKind, app: AppName, ai = true): GateCopy {
  const { noun } = APP_ITEMS[app];
  if (kind === 'sign_in')
    return {
      asked: 'needs you signed in.',
      title: 'Sign In to Continue',
      lead: 'Sign in, or make a free account in under a minute, for all of this.',
      cta: 'Sign In or Create Account',
      busy: 'Signing In…',
      footnote: 'Free to start. We email you a code, no password.',
      benefits: signInBenefits(app, ai),
    };
  return {
    asked: `needs this ${inSentence(noun)} synced first.`,
    title: `Sync This ${noun}`,
    lead: `Right now it is saved only in this browser. Sync it to ${app} for all of this.`,
    cta: `Sync ${noun}`,
    busy: 'Syncing…',
    footnote: 'You can take it offline again any time.',
    benefits: SYNC_BENEFITS,
  };
}

/** The toast once a sync is done. */
export const syncedToast = (app: AppName): string =>
  `Synced. Your ${inSentence(APP_ITEMS[app].noun)} is on ${app} now.`;
