import type { ReactNode } from 'react';
import { APP_ORDER, appList, type AppId, type HelpScope } from '@liveworkspace/help-registry';
import { trustedConstant } from '@liveworkspace/trusted-types';

// One app at a time under All Apps (liveworkspace/docs/specs/017-help/help-centre.md "One app at a time under All
// Apps"). All Apps holds every app's version of an article; the reader chooses one (the lens) or reads the shared
// text. The page carries every version, and `data-lens` on <html> (an app id, or none for All) picks what shows, by
// the styles below, so choosing never re-renders the article and the page is right before it paints.
//
// What each piece of an article carries:
// - `data-lens-only="<app> …"`: shows only through one of those apps' lens (an app's own word in `<Per>`).
// - `data-lens-all`: the shared word beside them, shown under All and through a lens with no word of its own.
// - `data-lens-for="<app> …"`: shown under All and through those apps' lens, gone through any other (inline app
//   text, a note box).
// - `data-lens-shared`: shown under All only (the "Works the same in…" line, a note box's app row).

// AppSwitch's HELP_APPLIES_ATTR, written out: AppSwitch is a client module, and this one is read on the server too.
const HELP_APPLIES_ATTR = 'data-help-applies';

/** The `localStorage` key the chosen app is kept under. */
export const LENS_KEY = 'help-lens';

/** The attribute on <html> naming the chosen app. */
export const LENS_ATTR = 'data-lens';

/** A space list, as `~=` matches it. */
export const lensList = (apps: readonly AppId[]) => apps.join(' ');

/** The styles every lens needs, one rule set per app. Placed once by the article shell under All Apps. */
export function lensCss(): string {
  const rules = [
    '[data-lens-only]{display:none}',
    '[data-note-panel]:not([data-note-shown]){display:none}',
  ];
  for (const app of APP_ORDER) {
    const lens = `html[${LENS_ATTR}="${app}"]`;
    rules.push(
      `${lens} [data-lens-only~="${app}"]{display:revert}`,
      `${lens} [data-per]:has(>[data-lens-only~="${app}"])>[data-lens-all]{display:none}`,
      `${lens} [data-lens-for]:not([data-lens-for~="${app}"]){display:none}`,
      `${lens} [data-lens-shared]{display:none}`,
      `${lens} [data-note-panel][data-lens-for~="${app}"]{display:block}`,
      // Through a lens a note is the article's own text, as in that app's help: no box, the body's words.
      `${lens} [data-note-group]{border-color:transparent;background:none;padding:0;margin:0;--note-text:var(--color-slate-600);--note-text-dark:var(--color-slate-300)}`,
      `${lens} [data-note-group] :is(p,li){font-size:15px;line-height:1.8}`,
      `${lens} [data-note-group] p{margin-bottom:1rem}`,
    );
  }
  return rules.join('\n');
}

/**
 * Sets the lens before the article paints: the stored app when this article applies to it, else none (All). Placed
 * as the first child of the article shell's root, whose `data-help-applies` names the article's apps. Fixed text,
 * its only inputs the page's own attributes and the reader's own stored choice.
 */
export const LENS_BOOT_SCRIPT = trustedConstant(
  `(function(){try{var r=document.currentScript.parentElement,a=(r.getAttribute('${HELP_APPLIES_ATTR}')||'').split(','),l=localStorage.getItem('${LENS_KEY}'),h=document.documentElement;if(l&&a.indexOf(l)>=0)h.setAttribute('${LENS_ATTR}',l);else h.removeAttribute('${LENS_ATTR}')}catch(e){}})()`,
);

/**
 * A word that differs per app (`<Per>`, `<AppName />`, `<Cli />`, `<Noun />`). In an app's help, that app's word,
 * else the shared one. Under All Apps, every app's word, each shown through its own lens, and the shared one under
 * All. Markdown for agents reads the shared word alone (`data-agent-skip` on the apps' own).
 */
export function LensWord({
  scope,
  words,
  shared,
}: {
  scope: HelpScope;
  words: Partial<Record<AppId, ReactNode>>;
  shared: ReactNode;
}) {
  if (scope !== 'all') return <>{words[scope] ?? shared}</>;
  return (
    <span data-per="">
      <span data-lens-all="">{shared}</span>
      {APP_ORDER.filter((app) => words[app] !== undefined).map((app) => (
        <span key={app} data-lens-only={app} data-agent-skip="">
          {words[app]}
        </span>
      ))}
    </span>
  );
}

/** `values` read as a list ("canvases, plans or designs"), each once, in the order given. */
export function wordList(values: readonly string[], join: 'or' | 'and' = 'or'): string {
  const once = [...new Set(values)];
  if (once.length <= 1) return once.join('');
  return `${once.slice(0, -1).join(', ')} ${join} ${once[once.length - 1]}`;
}

/** Inline text for some apps under All Apps: shown under All and through their lens. */
export function LensFor({ apps, children }: { apps: readonly AppId[]; children: ReactNode }) {
  return <span data-lens-for={lensList(apps)}>{children}</span>;
}

/** The note panels' label for a reader with no styles (and Markdown for agents): "In livediagram". */
export const noteLabel = (apps: readonly AppId[]) => `In ${appList(apps)}`;
