# Marketing assets

The `marketing/` folder (repo root) holds outbound promotional material: copy
for directory listings, app stores, launch posts, and social, plus media
(logos, screenshots, social cards). It is distinct from three neighbours:

- [`docs/specs/`](../README.md) is the product source of truth (what to build).
- [`docs/`](../..) is developer- and user-facing documentation (how to run,
  host, contribute).
- `apps/marketing` is the live landing **site** at `/` (see
  [16-marketing-site](marketing-site.md)); `marketing/` is the **off-site**
  copy and assets that list and promote the product elsewhere.

## Golden rule: claims map to shipped features

Same rule as the landing page ([16](marketing-site.md)): every claim in
`marketing/` must correspond to something a visitor can do today. The unshipped
items in [02-prototype-scope](../005-project-roadmap/prototype-scope.md) (team workspaces,
transactional email, CRDT / conflict-free editing) must not appear, even
softened. When the editor gains or loses a feature, update the affected copy in
the same change. Counts (templates, themes, shapes) must match
their source of truth, as pinned by the live app's tests.

## Layout

```
marketing/
  README.md              what the folder is for + house style
  copy/
    facts.md             canonical fact sheet; all copy derives from it
    taglines.md          one-liners bucketed by character budget
    descriptions.md      blurbs bucketed by word / character budget
    tags.md              one-word tags / keywords bucketed by platform
  media/                 see media/README.md
    desktop/             desktop product screenshots, captioned (none yet)
    mobile/              mobile product screenshots, captioned (none yet)
```

`copy/facts.md` is the single source the taglines and descriptions are built
from. Change a fact there first, then propagate. The other copy files annotate
each variant with its length budget so a listing field's limit maps to a ready
variant (for example a 35-char tagline slot uses a `<= 30` line; a 500-word
listing body uses the ~500-word description).

## Tone & brand

Inherits [16](marketing-site.md) and [00-purpose](../001-project-vision/purpose.md): plain,
confident, understated; a multiplayer-from-the-start website builder for teams who
already make a site's parts together. It never claims livedesign's logos, wireframes,
photos or 3D models, except a design placed on a site. Lead with the hook:
the editor works without signing in (open a link, build, publish), and say that
publishing asks for a free account. Be honest about trade-offs (realtime is last-write-wins,
not CRDT). A Pro feature that is built but not switched on, such as custom domains, stays out until it is. Say "free, MIT-licensed, almost every feature on the free plan" where the
format allows ([03](../002-project-scope/open-source-and-business-model.md)). Product name
**livesites** (lowercase); brand colour cyan `#06b6d4`, text and fills in `#155e75`
(`packages/tailwind-config/theme.css`). No em dashes in the copy.

## Media

Binary assets live under `marketing/media/` (see its README for the suggested
sub-layout and brand guidance). Prefer SVG for logos and optimised PNG / WebP
for screenshots; screenshots should show a real site being built, with visible
multiplayer cursors, since "no sign-in, real-time" is the pitch. Keep heavy
binaries out of git where practical.
