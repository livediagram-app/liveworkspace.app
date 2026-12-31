// The words of a diagram kept in GitHub (docs/specs/027-repositories/github-diagrams.md "In the editor"): the badge's,
// the panel's and the toasts', worked out from where it stands. Names from GitHub are only ever shown as text.
import type {
  GithubKeepNotice,
  GithubKeepState,
  GithubKeepView,
  GithubLinkState,
  GithubNotKeptReason,
  GithubTabChange,
} from '@livediagram/api-schema';
import { DAY_MONTH, TIME } from '@liveworkspace/ui/date-format';

export type GithubTone = 'neutral' | 'brand' | 'sky' | 'amber' | 'rose';
export type GithubMark = 'lock' | 'unlock' | 'person' | 'pull' | 'warning' | 'problem';

export const firstName = (name: string): string => name.trim().split(/\s+/)[0] || 'Someone';

/** "today at 09:12", or "3 Nov at 09:12". */
export function whenWords(at: number, now = Date.now()): string {
  const day = (t: number) => new Date(t).toDateString();
  return `${day(at) === day(now) ? 'today' : DAY_MONTH.format(at)} at ${TIME.format(at)}`;
}

/** ", by Sam Okafor, today at 09:12": as much of it as is known. */
export const byWhen = (by: string | null, at: number | null): string =>
  `${by ? ` by ${by}` : ''}${at === null ? '' : `${by ? ',' : ''} ${whenWords(at)}`}`;

/** The badge: its words, its hover line, its colour and its glyph. */
export function badgeWords(entry: { state: GithubKeepState; view: GithubKeepView | null }): {
  label: string;
  line: string;
  tone: GithubTone;
  mark: GithubMark;
} {
  const { state, view } = entry;
  const pull = view?.pull ? `#${view.pull.number}` : 'its pull request';
  if (state === 'editing') {
    if (view?.holder?.you)
      return {
        label: 'Unlocked',
        line: 'Only you can change it. Lock it to open a pull request.',
        tone: 'brand',
        mark: 'unlock',
      };
    return {
      label: view?.holder ? `${firstName(view.holder.name)} Is Editing` : 'Being Edited',
      line: 'Kept in GitHub. One person edits it at a time.',
      tone: 'sky',
      mark: 'person',
    };
  }
  if (state === 'review')
    return {
      label: 'In Review',
      line: `Kept in GitHub. This is the version in ${pull}.`,
      tone: 'amber',
      mark: 'pull',
    };
  if (state === 'clash')
    return {
      label: 'Clash',
      line: `It changed in both places. Settle it in ${pull}.`,
      tone: 'rose',
      mark: 'warning',
    };
  if (state === 'file_problem')
    return {
      label: 'File Problem',
      line: "Its file in GitHub can't be used, so this is the last good version.",
      tone: 'rose',
      mark: 'problem',
    };
  return {
    label: 'Locked',
    line: 'Kept in GitHub. Unlock it to make a change.',
    tone: 'neutral',
    mark: 'lock',
  };
}

export type ChangeLine = {
  mark: 'added' | 'removed' | 'changed';
  name: string;
  verb: string;
  /** The tab it is on, or null when the line is the tab. */
  tab: string | null;
};

export const CHANGE_LINES_MAX = 5;

/** What changed, a line each, and how many more there are. */
export function changeLines(changes: readonly GithubTabChange[]): {
  lines: ChangeLine[];
  more: number;
} {
  const all: ChangeLine[] = [];
  let total = 0;
  for (const c of changes) {
    if (c.kind !== 'changed') {
      total++;
      all.push({
        mark: c.kind === 'renamed' ? 'changed' : c.kind,
        name: c.tab,
        verb: c.kind === 'renamed' ? 'tab renamed' : `tab ${c.kind}`,
        tab: null,
      });
      continue;
    }
    // A tab changed with no element: its settings.
    if (c.total === 0) {
      total++;
      all.push({ mark: 'changed', name: c.tab, verb: 'tab changed', tab: null });
      continue;
    }
    total += c.total;
    for (const mark of ['added', 'removed', 'changed'] as const)
      for (const name of c[mark]) all.push({ mark, name, verb: mark, tab: c.tab });
  }
  const lines = all.slice(0, CHANGE_LINES_MAX);
  return { lines, more: total - lines.length };
}

/** The pull request's title to start from: what changed when it is one thing, else the diagram. */
export function suggestedTitle(changes: readonly GithubTabChange[], diagram: string): string {
  const { lines, more } = changeLines(changes);
  const [only] = lines;
  if (!only || lines.length > 1 || more > 0)
    return changes.length === 1 && changes[0]!.kind === 'changed'
      ? `Update ${changes[0]!.tab}`
      : `Update ${diagram}`;
  if (only.tab === null)
    return only.mark === 'added'
      ? `Add the ${only.name} tab`
      : only.mark === 'removed'
        ? `Remove the ${only.name} tab`
        : `Update ${only.name}`;
  if (only.mark === 'added') return `Add ${only.name} to ${only.tab}`;
  if (only.mark === 'removed') return `Remove ${only.name} from ${only.tab}`;
  return `Change ${only.name} on ${only.tab}`;
}

/** What is wrong with the file, for the panel. */
export function problemWords(problem: NonNullable<GithubKeepView['problem']>): {
  title: string;
  heading: string;
  text: string;
  /** The button to its place on GitHub. */
  link: string;
} {
  const { kind, line, by, at } = problem;
  const changed = by || at !== null ? `Changed on main${byWhen(by, at)}. ` : '';
  const catchUp = 'this diagram catches up within a minute.';
  const unreadable = {
    title: "Can't Read the File",
    link: line === null ? 'View the File on GitHub' : `View Line ${line} on GitHub`,
  };
  switch (kind) {
    case 'deleted':
      return {
        title: 'The File Is Gone',
        heading: 'Your copy is safe here.',
        text: 'Put the file back, or take this diagram out of livediagram.toml to unlock it.',
        link: 'View the Deletion on GitHub',
      };
    case 'duplicate':
      return {
        title: 'Two Files, One Diagram',
        heading: 'Two files on main say they are this diagram.',
        text: `Nothing here changed. Delete one and ${catchUp}`,
        link: 'View the File on GitHub',
      };
    case 'too_large':
      return {
        title: "Can't Take Main's Version",
        heading: 'This diagram is too large to keep in History.',
        text: `${changed}Nothing here is replaced without a copy, so it stays as it is. Make it smaller in GitHub, or split it, and ${catchUp}`,
        link: 'View the File on GitHub',
      };
    case 'file_too_large':
      return {
        ...unreadable,
        heading: 'The file is too large.',
        text: `${changed}Make it smaller and ${catchUp}`,
      };
    case 'other_diagram':
      return {
        ...unreadable,
        heading: 'The file is another diagram.',
        text: `${changed}Put this diagram's file back and ${catchUp}`,
      };
    case 'not_a_diagram':
      return {
        ...unreadable,
        heading: "The file isn't a livediagram file.",
        text: `${changed}Fix the file and ${catchUp}`,
      };
    default:
      return {
        ...unreadable,
        heading: line === null ? "The file isn't valid JSON." : `Line ${line} isn't valid JSON.`,
        text: `${changed}Fix the file and ${catchUp}`,
      };
  }
}

/** The toast an open editor shows once for what last happened. `editor`: whether this person may unlock it, and so is
 * told where unmerged edits went. `history`: it offers Open History. */
export function noticeWords(
  notice: GithubKeepNotice,
  diagram: string,
  editor: boolean,
): { message: string; tone: 'success' | 'info'; history: boolean } {
  const kept = editor ? ' The edits are in History.' : '';
  const pull = notice.pull ? `#${notice.pull}` : 'The pull request';
  switch (notice.kind) {
    case 'merged':
      return {
        message: `${pull} merged. "${diagram}" matches main.`,
        tone: 'success',
        history: false,
      };
    case 'closed':
      return {
        message: `${pull} was closed, so this is main's version again.${kept}`,
        tone: 'info',
        history: editor,
      };
    case 'idle':
      return {
        message: `Locked after an idle hour.${kept}`,
        tone: 'info',
        history: editor,
      };
    default:
      return {
        message: `Main changed. "${diagram}" matches it now.`,
        tone: 'info',
        history: false,
      };
  }
}

/** Why a diagram the repository lists did not lock, on its pill and in full. */
export const NOT_KEPT_WORDS: Record<GithubNotKeptReason, { label: string; line: string }> = {
  no_access: {
    label: "Can't Be Managed",
    line: 'whoever connected the repository may not manage it here.',
  },
  needs_pro: {
    label: 'Needs Pro',
    line: 'its space is on Free. It locks by itself once the space has Pro.',
  },
  no_file: { label: 'No File Yet', line: 'run livediagram sync once to write its file.' },
  file_problem: { label: 'File Problem', line: "its file can't be read." },
  other_repository: { label: 'Kept Elsewhere', line: 'another repository already keeps it.' },
  shared_tab: { label: 'Shares a Tab', line: 'one of its tabs is also in another diagram.' },
};

/** A repository's one line under its name. */
export function linkWords(link: GithubLinkState, locked: number, error?: string): string {
  switch (link) {
    case 'in_charge':
      return locked === 0
        ? 'In charge of no diagrams yet'
        : `In charge of ${locked} ${locked === 1 ? 'diagram' : 'diagrams'}`;
    case 'waiting':
      return 'Reading livediagram.toml…';
    case 'no_link_file':
      return 'No livediagram.toml at its root, so nothing locks';
    case 'not_in_charge':
      return 'Saves copies only, so nothing locks';
    case 'other_host':
      return 'Linked to another livediagram, so nothing locks';
    case 'too_many_files':
      return 'Too many diagram files to read, so nothing locks';
    default:
      return error
        ? `livediagram.toml can't be read: ${error}`
        : "livediagram.toml can't be read, so nothing moves";
  }
}
