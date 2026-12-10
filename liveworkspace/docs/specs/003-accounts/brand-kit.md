# Brand kits

A **brand kit** is a brand saved once so any document can wear it: logos for light and dark pages, a palette of named
colours, and a heading face over a body face (Work Tracker 1649; owner, 2026-12-09: the approved design, option A).
Canva and Pitch keep a brand the same way. A person has one kit of their own, and each team has one. The kit is the
platform's, kept by accounts beside the settings, so every app can read it; livedocuments is the first app that wears
it ([livedocuments brand-kit.md](../../../../livedocuments/docs/specs/011-theme/brand-kit.md)).

## What a kit holds

| Part          | What it is                                                                                                                                   | Limits                                                                                     |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Name          | What the kit is called where it is offered ("Northwind Studio"). Empty, a team's kit is called by the team's name and a person's "My Kit".  | Up to 60 characters, trimmed                                                               |
| Logos         | One for light pages and one for dark pages, each optional                                                                                    | A PNG, WebP or JPEG picture inline (`data:image/…;base64,`), at most 15 000 characters each |
| Colours       | Named colours, each with a **role**: Primary, Accent, Highlight, Light Ground, Dark Ground or Other                                          | Up to 10; a name up to 24 characters; `#rrggbb`                                            |
| Fonts         | A heading face and a body face, each one of the shared typefaces (`@liveworkspace/model-core/fonts`)                                         | Font ids only: uploading a font is a later step (licences and loading)                    |
| Start branded | A team's switch: **Start new team documents branded**. A person's kit has none                                                               | On or off, off by default                                                                  |

The kit's shape, its limits and the one reader both sides run (`parseBrandKit`) are `@liveworkspace/settings/brand-kit`.
A stored kit read back through it keeps what is valid and drops the rest (a colour with a bad hex, a sixth Primary is
kept: roles may repeat), so a kit written by an older or newer client never breaks a reader.

**Logos are small pictures kept inline.** The kit editor fits an uploaded logo (PNG, JPEG, WebP or SVG) inside 480 by
240 pixels and encodes it as WebP (PNG where the browser can't), lowering the quality until it fits the 15 000
characters (about 11 KB), so the kit reads in one request and draws the same in every app, in Settings, on the team
page and on a page, with no gallery grant. A document that wears a logo gets its own copy through the app's image
upload when it is applied ([livedocuments brand-kit.md](../../../../livedocuments/docs/specs/011-theme/brand-kit.md#the-logo)).

## Who may do what

| Kit           | Read                          | Change or remove     |
| ------------- | ----------------------------- | -------------------- |
| A person's    | that person, in any app       | that person          |
| A team's      | every joined member           | the team's admins    |

A guest has no kit and is offered none. An API token or workspace token reaches neither (the account doors refuse
them before these routes, as for AI keys).

## Where it is kept

In accounts' `settings` table, which already holds a JSON object per owner and scope, so no new table and no
migration: the kit is three rows of its owner, under scopes no app's settings use.

| Owner (`owner_id`)  | Scope                  | What the row holds                                 |
| ------------------- | ---------------------- | -------------------------------------------------- |
| `user_…`            | `brand-kit`            | the kit without its logos                          |
| `user_…`            | `brand-kit-logo-light` | `{ "url": "data:image/…" }`, absent with no logo   |
| `user_…`            | `brand-kit-logo-dark`  | the same, for dark pages                           |
| `team:<teamId>`     | the same three         | a team's kit                                       |

Each row stays under the table's 16 KB check. A save writes the three rows in one batch, so a kit never shows half
saved. A team's rows go in the batch that deletes the team; a person's go when their account closes (every row of
theirs does). **Reset All Settings keeps the kit**: it is the person's work, not a preference, so the reset leaves
the `brand-kit` scopes alone.

## The account API

On both doors (the session on liveworkspace.app, an account's bearer through an app's router as
`/api/workspace/account/…`):

| Route                                       | Who            | Answer                                                                                               |
| ------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `GET /api/account/brand-kit`                | the person     | `{ kit: BrandKit \| null, canEdit: true }`                                                            |
| `PUT /api/account/brand-kit { kit }`        | the person     | the saved kit as read back; `400 brand_kit_invalid` for a body that is no kit; `413 brand_kit_too_large` |
| `DELETE /api/account/brand-kit`             | the person     | `{ kit: null }`                                                                                      |
| `GET /api/account/teams/:id/brand-kit`      | a member       | `{ kit, canEdit }`, `canEdit` for an admin; `404 not_found` for anyone else                          |
| `PUT` and `DELETE` the same                 | an admin       | as the person's; `403 admin_only` for a member                                                       |

A body over 48 KB is refused before it is read (`413 brand_kit_too_large`). A kit with nothing in it (no logo, no
colour, the default faces, no name) saves as no kit.

## Where people edit it

- **A team's kit**: the **Brand** tab of the team's page in the Explorer, beside Assets
  ([one-explorer.md](../004-index/one-explorer.md#a-spaces-tabs)). Its admins edit it in place; a member sees it,
  read only, with "Admins edit · everyone uses".
- **A person's kit**: **Settings › Brand Kit**, under Account, the same editor
  ([site.md](../010-site/site.md#settings)).

The editor (`BrandKitEditor`, `@liveworkspace/settings-ui/brand-kit`) is one card of sections: **Logos** (two tiles,
On light pages and On dark pages, each with Upload or Replace and Remove), **Colours** (a swatch per colour, its name
and role under it, **Add Colour**, and each one's name, role and hex editable in place; the colour itself is chosen
with the platform's colour field), **Fonts** (Headings and Body, each a select of the shared typefaces shown in its
own face) and, on a team's kit, the **Start new team documents branded** switch with "Anyone can still change a
document's style." Beside it a **Preview** shows a title slide in the kit's dark ground and an article in its light
one, in its faces and colours. Changes are a draft until **Save Kit**; **Discard** drops them; a team's kit says
who may edit it. Every state is drawn: loading, a read that failed (with Try Again), saving, a refusal in words.

## Telemetry

The apps count a kit applied, never what it holds (livedocuments' `Tab·Changed·BrandKit`). Accounts counts nothing
of the kit.
