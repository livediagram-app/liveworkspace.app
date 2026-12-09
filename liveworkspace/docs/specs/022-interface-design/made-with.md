# Made with

Status: built.

Everything someone shares in public is seen by people who do not use the apps yet. Each of those surfaces carries one
small, quiet link, **Made with <app>**: the words and the app's real logo (its prism and wordmark), linking to the
app's marketing site. It is one pattern in every app, drawn by one component, never a design of each app's own.

## Where it shows

| Surface                                                                             | Where on it                                                   | Opens        |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------ |
| A liveplanner form's page                                                           | under the form, beside Report This Form                       | a new tab    |
| A liveplanner public roadmap                                                        | at its foot                                                   | a new tab    |
| A share view (`/document/shared`, `/project/shared`, `/design/shared`) in every app | the bottom bar, before Tools                                  | the same tab |
| An embed (`/embed?s=`) in every app                                                 | the bottom-left row, after Open in <App> and the tab switcher | a new tab    |
| A Community post opened in its app                                                  | the bottom bar, as a share view                               | the same tab |
| A liveknowledge public site (`/kb/<site>/`)                                         | the footer's "Published with liveknowledge" badge             | the same tab |
| A shared walkthrough on liveworkspace.app                                           | its header (the walkthrough's own "Made with <app>")          | the same tab |

- **A form and a roadmap open a new tab,** so a respondent's answers and a voter's place are never lost, and a form
  framed on another site (its Embed code) never navigates the frame. **An embed always opens a new tab**: the frame
  stays on its host's page.
- **Not on:** a live embed inside another of our apps (its host's own row holds Open, and its readers are already
  ours), a workbench frame, an exported file or image, a live image (an SVG, which holds no link), a share card.
- **liveknowledge's public site** keeps its own words ("Published with"), drawn in its HTML without a script; it
  carries the same tags.

## Who sees it

In an editor (a share view, an embed, a Community post) the badge is for a link's visitor, never the item's own
people (`showsMadeWith` in `@liveworkspace/workbench/lib/made-with`):

- **Shown** to a session that came by a link (a share code, or a Community post's public link) when it is signed out,
  whatever the link's level, or signed in as a Viewer or Participant who is not a member of the item's team.
- **Never shown** to the item's owner, to anyone who opened it by their own access (a team member in the team's
  library, a direct grant), to a signed-in Editor, or before the session is known (the editor's first paint), so it
  never flashes in the editor itself.
- **Every role, no action.** The badge is a link out and changes nothing, so an Editor, a Participant and a Viewer
  differ only by the rule above.

A form's page, a public roadmap and a public site are read by anyone and kept at the edge, so they show it to every
reader.

## Paid plans

Every tier shows it, Pro and Pro for Teams included. The subscription spec decides this
([Subscription](../019-subscription/subscription.md)): nothing is a Pro-only feature, Pro raises only the limits on
what costs us to run, and whether an owner subscribes is never shown to anyone outside their account or team, which a
badge that disappeared for paying owners would tell every visitor.

## The link

`https://www.<app>.app/?utm_source=made-with&utm_medium=badge&utm_campaign=<app>`: the app's marketing site (the
local one on a dev server, by `APP_SITES`), tagged so a visit is counted as one the badge brought. `madeWithUrl(id)`
and `madeWithHref(base, app)` in `@liveworkspace/sites/made-with` spell it once. The link sends no opener
(`rel="noopener"`) and keeps the referrer.

## How it looks

`MadeWith` in `@liveworkspace/ui`:

- **Text** (a page's foot, an editor's bottom bar): "Made with" in 13px slate-500 (slate-400 on dark), the logo
  beside it, darkening on hover. The logo is `sm` under a page and `xs` in a bar.
- **Pill** (over an embed's canvas): the embed chrome's frosted pill (white at 90% on light, slate-900 at 90% on
  dark), 11px, `xs` logo, matching Open in <App> beside it.
- **Short of room** the words and the wordmark drop and the prism stays: an editor's bar on a phone (liveknowledge's phone bar, already full with its three views and More, leaves it out), an embed under
  480px wide. The link keeps its name ("Made with livediagram") for assistive tech either way.
- Keyboard reachable in reading order, with the brand focus ring; a 44px touch area on a touch screen. It sits in a
  bar or a corner row, so it never covers the canvas's content or its controls.
