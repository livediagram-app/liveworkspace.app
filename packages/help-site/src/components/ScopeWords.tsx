import {
  APP_ORDER,
  appList,
  SCOPE_WORDS,
  type AppId,
  type HelpScope,
} from '@liveworkspace/help-registry';
import type { ReactNode } from 'react';
import { capital as capitalise } from '../art/noun';
import { AppMarkRow, rowOrder } from './AppMarks';
import { LensWord, wordList } from './Lens';

// The words shared copy reads per scope (liveworkspace/docs/specs/017-help/help-centre.md "The work's name"), and the
// article header's Applies To row. Bound to the help centre's scope by createUseMdxComponents, so an article writes
// `<Noun />`, `<AppName />`, `<Cli />` and `<Per>` with no import. Under All Apps each carries every app's word, for
// the lens to choose from (help-centre.md "One app at a time under All Apps"), the shared one showing under All.

/** Each app's word, and the shared one, as `pick` makes it from the scope's words. */
function wordsOf(pick: (scope: HelpScope) => string): {
  words: Partial<Record<AppId, string>>;
  shared: string;
} {
  return {
    words: Object.fromEntries(APP_ORDER.map((app) => [app, pick(app)])),
    shared: pick('all'),
  };
}

/** The scope's word for the work: canvas, plan, document, design or Space, and "file" under All Apps. */
export function Noun({
  scope,
  plural = false,
  capital = false,
}: {
  scope: HelpScope;
  plural?: boolean;
  capital?: boolean;
}) {
  const pick = (s: HelpScope) => {
    const word = plural ? SCOPE_WORDS[s].nouns : SCOPE_WORDS[s].noun;
    return capital ? capitalise(word) : word;
  };
  return <LensWord scope={scope} {...wordsOf(pick)} />;
}

/** The scope's word for one part of the work: "tab" everywhere but liveknowledge, whose interface never says tab and
 *  calls them pages (liveworkspace/docs/specs/018-automations/automations.md "Naming"). */
export function TabWord({
  scope,
  plural = false,
  capital = false,
}: {
  scope: HelpScope;
  plural?: boolean;
  capital?: boolean;
}) {
  const pick = (s: HelpScope) => {
    const word = `${s === 'liveknowledge' ? 'page' : 'tab'}${plural ? 's' : ''}`;
    return capital ? capitalise(word) : word;
  };
  return <LensWord scope={scope} {...wordsOf(pick)} />;
}

/** The Explorer's switch to every app's items: "All" in an app, "All Apps" on liveworkspace.app (the All Apps help). */
export function AllLabel({ scope }: { scope: HelpScope }) {
  return <>{scope === 'all' ? 'All Apps' : 'All'}</>;
}

/** The scope's app's name, lower case like its logo; liveworkspace under All Apps. */
export function AppName({ scope }: { scope: HelpScope }) {
  return <LensWord scope={scope} {...wordsOf((s) => SCOPE_WORDS[s].name)} />;
}

/** The scope's app's command line, as code: `livediagram`; `liveworkspace`, every app's at once, under All Apps. */
export function Cli({ scope }: { scope: HelpScope }) {
  const { words, shared } = wordsOf((s) => SCOPE_WORDS[s].cli);
  const code = (word: string) => <code>{word}</code>;
  return (
    <LensWord
      scope={scope}
      words={Object.fromEntries(Object.entries(words).map(([app, w]) => [app, code(w)]))}
      shared={code(shared)}
    />
  );
}

/** What `<Per>` takes: a word or phrase per app, and the shared one. */
export type PerProps = Partial<Record<AppId, ReactNode>> & {
  /** The shared word, for All Apps and an app with no word of its own. Without it, All Apps reads the apps' words
   *  as a list. */
  all?: ReactNode;
  /** The list's last joining word: "or" (the default) or "and". */
  join?: 'or' | 'and';
};

/**
 * A word or phrase that differs per app, written once in shared copy: `finding <Per livediagram="canvases"
 * liveplanner="plans" />`. The scope's word in an app's help, else `all`; under All Apps `all`, or the apps' words
 * as a list when there is no `all` ("canvases or plans"), each app's through its lens.
 */
export function Per({ scope, all, join = 'or', ...props }: PerProps & { scope: HelpScope }) {
  const words: Partial<Record<AppId, ReactNode>> = {};
  for (const app of APP_ORDER) if (props[app] !== undefined) words[app] = props[app];
  const listed = Object.values(words).every((w) => typeof w === 'string')
    ? wordList(Object.values(words) as string[], join)
    : undefined;
  const shared = all ?? listed;
  if (shared === undefined)
    throw new Error('[help] <Per> with a word that is not text needs all="…" for All Apps');
  return <LensWord scope={scope} words={words} shared={shared} />;
}

/** The line under the Applies To row: "Every liveworkspace app", or the apps by name. */
export function appliesToLine(apps: readonly AppId[], scope: HelpScope | undefined): string {
  if (apps.length >= APP_ORDER.length) return 'Every liveworkspace app';
  return appList(rowOrder(apps, scope));
}

/** An article header's Applies To row (help-centre.md "The logos"): the apps' marks, the current app first and
 *  ringed, with the line naming them under it. */
export function AppliesTo({
  apps,
  scope,
}: {
  apps: readonly AppId[];
  scope: HelpScope | undefined;
}) {
  if (apps.length === 0) return null;
  return (
    <div data-applies-to="" className="flex flex-col items-start gap-1.5 md:items-end">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-(--hero-muted)">
        Applies To
      </p>
      <AppMarkRow apps={apps} scope={scope} size={22} />
      <p className="text-xs text-(--hero-muted)">{appliesToLine(apps, scope)}</p>
    </div>
  );
}
