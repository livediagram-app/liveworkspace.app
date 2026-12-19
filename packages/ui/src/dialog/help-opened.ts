// The one telemetry event a header's Help sends when it opens an article (each product's
// docs/specs/017-telemetry/telemetry.md: `UI·Opened·<the article's help telemetry id>`, as every help deep link
// does). An app's own help link (its HelpArticleLink) sends it itself, by its article key, and hands HeaderHelpLink
// its `onClick`; a shared package's Help (Automations, Pro, Snapshots, the workbench's own surfaces, Settings,
// Community) passes none, so HeaderHelpLink tells this binding instead. The app binds it once at startup: each
// editor through configureWorkbench (@liveworkspace/workbench/bindings), with its help registry's
// helpPathTelemetryId. Unbound (a site that keeps no help telemetry, a test) it sends nothing.

type HelpOpened = (helpPath: string) => void;

let opened: HelpOpened = () => {};

/** Where a Help's opening goes: the app's `track('UI', 'Opened', <id of the help path>)`. */
export function bindHelpOpened(fn: HelpOpened): void {
  opened = fn;
}

/**
 * The help path of a help link's address: `/help/collaboration/snapshots/#take-one` (or the same on another
 * origin) is `collaboration/snapshots`, the path an app's helpPathTelemetryId takes.
 */
export function helpPathOfHref(href: string): string {
  const path = href.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '').split(/[?#]/)[0] ?? '';
  return path
    .split('/')
    .filter(Boolean)
    .filter((part, i) => !(i === 0 && part === 'help'))
    .join('/');
}

/** A header Help opened `href`: one event, through the app's binding. */
export function helpOpened(href: string): void {
  opened(helpPathOfHref(href));
}
