// Whether a browser is automated: one check, used by the visitor count (@liveworkspace/telemetry-client visitorKind),
// the silent sign-in (@liveworkspace/auth-client/silent), the first touch (@liveworkspace/attribution) and the
// telemetry service's own look at a request, so they agree on who is a person
// (liveworkspace/docs/specs/008-telemetry/telemetry.md "Likely real and likely bots").
//
// Only what a browser says of itself counts here: `navigator.webdriver`, which every driven browser sets unless it
// hides it, and a name in the user agent. Nothing it reads is kept or sent.

// The names crawlers, link previews, audits and headless browsers put in their user agent. `bot` is not matched
// inside `cubot`, a make of Android phone. No lookbehind: the inline scripts must parse in older Safari, where one
// would stop the whole script.
export const AUTOMATED_NAMES =
  '(?:^|[^u])bot|[^c]ubot|crawl|spider|slurp|mediapartners|facebookexternalhit|embedly|preview|lighthouse|headless|phantomjs';

const NAMED = new RegExp(AUTOMATED_NAMES, 'i');

// How our own test browsers name themselves when they open the live sites: this token added to the user agent. A
// browser Playwright drives already says so with `navigator.webdriver`; one an agent drives another way may not.
export const OWN_TEST_BROWSER = 'LiveworkspaceBot/1.0';

/** Whether a user agent names a crawler, a link preview, an audit, a headless browser or one of our own. */
export function namesAutomation(userAgent: string | null | undefined): boolean {
  return NAMED.test(userAgent ?? '');
}

type NavigatorLike = { webdriver?: boolean; userAgent?: string };

/** Whether this browser is automated, by its own account. */
export function isAutomatedBrowser(nav: NavigatorLike): boolean {
  return nav.webdriver === true || namesAutomation(nav.userAgent);
}

/** The same check as an ES5 expression for an inline script, where `nav` is the variable holding `navigator`. */
export function automatedBrowserSource(nav: string): string {
  return `(${nav}.webdriver||/${AUTOMATED_NAMES}/i.test(${nav}.userAgent||''))`;
}
