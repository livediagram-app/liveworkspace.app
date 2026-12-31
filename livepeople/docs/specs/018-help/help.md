# livepeople's help

## What it holds

Three categories of its own, **People**, **Catchups** and **Reviews**, lead the home page. The rest are the ones every app
has. An article only livepeople needs is in the catalogue's `livepeople.ts`. Everything else is a shared article with
livepeople's words in it (`<ForApps>`, `<NotFor>`, `<Per>`, and `byApp` for its title and summary), never a copy.

A shared article is shown only when it is true here. These are not, so they are left out: guests, share passwords, embeds,
live images, one-tab links, publishing to the Community, Ask and AI keys, comments on elements, walkthroughs,
snapshots and the canvas.

## What every article keeps to

- Limits and words come from `livepeople/packages/people/src`. Buttons are written as the editor prints them.
- Say what stays private wherever a reader decides something: sharing, a team, an export, the summary email, an assistant.
- Moving or sharing a person shares **the whole file**. Articles on sharing link to
  `collaboration/before-you-share-a-person` first.
- The people in examples and pictures are invented.
- A person's feelings, health or home life are never used as an example of a note.

## Look

The edition carries its own hero band and gold (`editions/livepeople/theme.css`). Text on
gold is dark in light and dark mode, never white. Its pictures are drawn in code from the same few parts
(`components/illustrations/kit.tsx`).

## Checks

`editions/livepeople/tests` runs the suites every edition has. The check that holds bold control names to the editor's own
starts once the editor prints **Finish Catchup**.
