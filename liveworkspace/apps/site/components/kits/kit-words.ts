// The words of Start a Project (liveworkspace/docs/specs/010-site/site.md "Start a Project"), kept apart from the
// components so each line is pinned by a test.
import {
  IndexError,
  kitLinksAmong,
  kitPassLevel,
  linkLevelOffered,
  type App,
  type Kit,
  type KitId,
  type KitPart,
  type KitRun,
  type Level,
} from '@liveworkspace/index-client';
import { BRAND_APPS } from '@liveworkspace/brand';
import { kindWords } from '@liveworkspace/explorer';
import type { KitTelemetryType } from '@liveworkspace/telemetry';

export const LEVELS: readonly Level[] = ['edit', 'participate', 'view'];

export const LEVEL_TITLES: Record<Level, string> = {
  edit: 'Editor',
  participate: 'Participant',
  view: 'Viewer',
};

const LEVEL_VERBS: Record<Level, string> = {
  edit: 'edit',
  participate: 'take part in',
  view: 'view',
};

/** An app's name as its logo spells it: "liveplanner". */
export const appName = (app: App): string => `live${BRAND_APPS[app].word}`;

/** A run's tile's line under the part's name: its kind and app, "Plan in liveplanner". */
export const partLine = (app: App): string => `${kindWords(app).one} in ${appName(app)}`;

/** The line under the role: what everyone who opens one file may do with the others. */
export const roleLine = (level: Level): string =>
  `Anyone who can open one of these files can ${LEVEL_VERBS[level]} the others.`;

/** What a part whose app lacks the chosen role gets instead, one line each; none when every app offers it. */
export function fallbackLines(kit: Kit, level: Level): string[] {
  return kit.parts
    .filter((part) => !linkLevelOffered(part.app, level))
    .map(
      (part) =>
        `${appName(part.app)} has no ${LEVEL_TITLES[level]} role, so ${part.name} opens to ${
          LEVEL_TITLES[kitPassLevel(part.app, level)]
        }s.`,
    );
}

/** A piece's line for the parts it shows that are on ("Shows Launch Keynote as a slideshow"), or null. */
export function showsLine(part: KitPart, kit: Kit, on: readonly KitPart[]): string | null {
  const shown = kitLinksAmong(part, on).map((link) => {
    const target = kit.parts.find((p) => p.slot === link.slot)!;
    return `${target.name} ${link.as}`;
  });
  return shown.length ? `Shows ${namesList(shown)}` : null;
}

/** Why Create waits with every piece off. */
export const NO_PIECES = 'Turn on at least one piece.';

/** Create's words: the full one, and the phone's, which names how many files. */
export const createLabels = (kit: Kit) => ({
  wide: 'Create Project',
  narrow: `Create ${kit.parts.length} Files`,
});

/** A kit card's foot: how many files it makes. */
export const filesLine = (kit: Kit): string => `${kit.parts.length} files`;

/** The docked bar's summary: how many files, and how many connections between them (every pair, both ways). */
export const makesLine = (kit: Kit): string => {
  const n = kit.parts.length;
  return `${filesLine(kit)}, ${n * (n - 1)} connections`;
};

/** The run's outcome: every part and connection made, some, or no part at all. */
type RunOutcome = 'ready' | 'partial' | 'none';

export function runOutcome(run: KitRun): RunOutcome {
  if (run.complete) return 'ready';
  return run.parts.some((p) => p.itemId) ? 'partial' : 'none';
}

export const OUTCOME_TITLES: Record<RunOutcome, string> = {
  ready: 'Your project is ready.',
  partial: 'Some of your project couldn’t be made.',
  none: 'Couldn’t start your project.',
};

/** The line under a failed run's title: how much was made, and what Retry or Try Again does. */
export function outcomeLine(kit: Kit, run: KitRun, project: string): string | null {
  const made = run.parts.filter((p) => p.itemId).length;
  const total = kit.parts.length;
  if (runOutcome(run) === 'ready') return null;
  if (made === 0) return `None of the ${total} files could be made. Try Again starts afresh.`;
  return `${made} of ${total} files made in “${project}”. Retry makes only what’s missing.`;
}

/** The parts a run made, in the kit's order, as Remove Files deletes them. */
export const madeParts = (kit: Kit, run: KitRun) =>
  kit.parts.filter((part) => run.parts.some((p) => p.slot === part.slot && p.itemId));

/** Names joined as people say them: "A", "A and B", "A, B and C". */
export function namesList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

const filesCount = (n: number) => (n === 1 ? 'the file' : `the ${n} files`);

/** Remove Files' confirm: its heading, asking, then while it deletes; what goes, in a line; and Delete's label. */
export const removeWords = (names: readonly string[], connections: number) => {
  const n = names.length;
  const links =
    connections > 0
      ? `, with their ${connections} ${connections === 1 ? 'connection' : 'connections'}`
      : '';
  return {
    ask: `Delete ${filesCount(n)} this made?`,
    busy: `Deleting ${filesCount(n)}…`,
    what: `${namesList(names)} ${n === 1 ? 'goes' : 'go'} for good${links}.`,
    delete: n === 1 ? 'Delete File' : `Delete ${n} Files`,
  };
};

/** The toast once Remove Files has deleted what the run made. */
export const removedToast = (count: number, project: string): string =>
  `Deleted ${filesCount(count)} from “${project}”.`;

/** The connections row: while the run works, then what it made. */
export function connectionsLine(
  kit: Kit,
  level: Level,
  run: KitRun | null,
): { text: string; failed: boolean } {
  if (!run) return { text: `Connecting ${kit.parts.length} files…`, failed: false };
  const { made, failed } = run.connections;
  const total = made + failed;
  if (total === 0 && run.parts.filter((p) => p.itemId).length < 2)
    return { text: 'Nothing to connect yet', failed: true };
  if (failed > 0) return { text: `${made} of ${total} connections made`, failed: true };
  const all = run.parts.filter((p) => p.itemId).length;
  const count = all * (all - 1);
  return {
    text: `${count} ${count === 1 ? 'connection' : 'connections'}, ${LEVEL_TITLES[level]}`,
    failed: false,
  };
}

/** Why a run, a retry or a removal was refused, in words. */
export function refusalWords(error: unknown, doing: 'create' | 'remove'): string {
  const code = error instanceof IndexError ? error.code : null;
  if (code === 'sign_in_required') return 'Sign in to create a project.';
  if (code === 'folder_not_found') return 'That project’s folder is gone. Start a new one.';
  if (code === 'rate_limited')
    return 'You’ve started a lot of projects in the last minute. Wait a minute, then try again.';
  if (code === null) return 'Couldn’t reach liveworkspace. Check your connection and try again.';
  return doing === 'create'
    ? 'Couldn’t create your project. Try again in a moment.'
    : 'Couldn’t delete those files. Try again in a moment.';
}

/** Each kit's token in liveworkspace.app's telemetry (@liveworkspace/telemetry KIT_TELEMETRY_TYPES). */
export const KIT_TELEMETRY: Record<KitId, KitTelemetryType> = {
  'software-project': 'SoftwareProject',
  'product-launch': 'ProductLaunch',
  'team-workshop': 'TeamWorkshop',
  'website-build': 'WebsiteBuild',
  'business-launch': 'BusinessLaunch',
  event: 'Event',
  'freelance-portfolio': 'FreelancePortfolio',
  'job-search': 'JobSearch',
  course: 'Course',
  'club-community': 'ClubOrCommunity',
  'study-project': 'StudyProject',
  hiring: 'Hiring',
};
