# More than YouTube

## What

The video element ([YouTube video element](youtube-video.md)) embeds **YouTube, Vimeo,
Loom, Figma, and Google Docs / Sheets / Slides**. Any other `http(s)` address frames as a
website ([The Website embed](website-embed.md)).

A seventh tile, **Embed File** (Live Embed until Work Tracker 1375), shows a file from our own apps live and read-only instead of a pasted link: it is
chosen in the Embed File dialog, never parsed from an address ([Live embeds](../013-workspace/embeds.md#live-embeds)).

## Why

The parser, the poster URL and the embed origin are the only provider-specific parts of
[YouTube video element](youtube-video.md), so each provider is one more case in them. There
is no `provider` field: the provider is derived from the link, like the video id.

Wireframes and other pages show live third-party content: a prototype, a video, a doc. The hard part, an iframe that
does not eat the canvas, is shared with the YouTube element.

## `embedTargetFor`

One function, `(url) => { provider, embedUrl, posterUrl?, label } | null`.

| Provider | Recognised                                                                                  | Embed as                                                                                           |
| -------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| YouTube  | the five shapes [YouTube video element](youtube-video.md) lists                             | `youtube-nocookie.com`, with a poster                                                              |
| Vimeo    | `vimeo.com/<digits>`, an unlisted `vimeo.com/<digits>/<hash>`, a channel's or group's video | `player.vimeo.com/video/<id>`, with `?h=<hash>` for an unlisted one                                |
| Loom     | `loom.com/share/<id>` or `loom.com/embed/<id>`                                              | `loom.com/embed/<id>`                                                                              |
| Figma    | any `figma.com` URL                                                                         | `figma.com/embed?url=<original>`                                                                   |
| Google   | `docs.google.com/{document,spreadsheets,presentation}/…`                                    | the same URL with `/edit` → `/preview`; a bare `/d/<id>` or `/present` link gets `/d/<id>/preview` |

Figma takes the **original URL as a query parameter** rather than a rewritten
path, so anything Figma accepts keeps working without this having to know
Figma's file-URL grammar. Google's `/preview` is its documented read-only embed
form, and the path check keeps a Google **Form**, which is not a site,
from being treated as one.

Host matching is exact after stripping `www.`, so `evil-vimeo.com` and
`loom.com.evil.test` are not providers. Non-http schemes are rejected before
anything else, so a `javascript:` URL whose text contains a provider name
cannot resolve.

## Only YouTube gets a poster

It is the only one of the five that publishes a thumbnail at a predictable URL.
The rest render a **named card with a Load button** instead: the provider's
name, and one deliberate press.

That keeps the rule that actually matters ([YouTube video element](youtube-video.md)): nothing third-party loads
until the user asks. A card that fetched a preview to look nicer would trade
away the whole reason the poster-then-iframe design exists.
