# Brand kits: blueprint

Derived from [brand-kit.md](../brand-kit.md). The spec decides; this file adds engineering precision. Paths are
relative to the repository root.

Scope, by file:

| File                                                                         | Role                                                                                               |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `packages/settings/src/brand-kit.ts`                                         | `BrandKit`, the roles, the limits, `parseBrandKit`, `isEmptyBrandKit`, `brandKitOwner`, the scopes |
| `liveworkspace/apps/accounts/src/brand-kit.ts`                               | `readBrandKit`, `saveBrandKitStatements`, `deleteBrandKitStatement`, `brandKitRoutes`              |
| `liveworkspace/apps/accounts/src/settings.ts`                                | `resetSettings` leaves the `brand-kit` scopes                                                      |
| `liveworkspace/apps/accounts/src/teams/manage.ts`                            | `deleteTeamRows` takes the team's kit                                                              |
| `liveworkspace/apps/accounts/src/account-api/bearer-door.ts`, `signed-in.ts` | the routes on both doors                                                                           |
| `packages/settings-ui/src/brand-kit/`                                        | `BrandKitEditor`, `useBrandKitDraft`, `fitLogo`, `BrandKitPanel` (Settings › Brand Kit)            |
| `packages/explorer/src/teams/page/TeamBrandTab.tsx`                          | The team page's Brand, a kind of its Assets folder                                                 |
| `packages/explorer/src/teams/team-logos.ts`, `TeamLogo.tsx`                  | The kept team logos (`teamLogoStore`) and the team icon that wears one (`TeamLogo`)                |

## Domain and naming

| Term   | Identifier                             | Meaning                                                                             |
| ------ | -------------------------------------- | ----------------------------------------------------------------------------------- |
| Kit    | `BrandKit`                             | `{ name, logos: { light, dark }, colours, fonts: { heading, body }, startBranded }` |
| Colour | `BrandColour`                          | `{ name, hex, role }`                                                               |
| Role   | `BrandRole`                            | `primary`, `accent`, `highlight`, `light`, `dark`, `other`                          |
| Owner  | `brandKitOwner(kind, id)`              | `user_…` for a person, `team:<id>` for a team                                       |
| Scopes | `BRAND_KIT_SCOPE`, `BRAND_LOGO_SCOPES` | `brand-kit`, `brand-kit-logo-light`, `brand-kit-logo-dark`                          |

## Behaviour and state

- **Read** (`readBrandKit`): one `SELECT scope, prefs FROM settings WHERE owner_id = ? AND scope IN (…three…)`; no
  `brand-kit` row is no kit (`null`); the logos are laid onto the kit from their rows; the whole is read through
  `parseBrandKit`.
- **Save** (`saveBrandKitStatements`): the kit parsed first (a body that parses to nothing is `brand_kit_invalid`); an
  empty kit (`isEmptyBrandKit`) is a delete. Otherwise one batch: `INSERT … ON CONFLICT DO UPDATE` of the kit row and of
  each logo row with a logo, and `DELETE` of each logo row without one.
- **Delete** (`deleteBrandKitStatement`): `DELETE FROM settings WHERE owner_id = ? AND scope IN (…three…)`.
- **Team rules**: `getMembership` (joined, the team not deleted); no membership answers `404 not_found`; a member's
  write `403 admin_only`.
- **Team logos** (`readTeamLogos`): one statement over the person's joined teams (`team_member` joined, the team not
  deleted) joined to their logo rows on the primary key (`owner_id = 'team:' || teamId`), only where the team's
  `brand-kit` row exists (a logo row alone is no kit). Each `url` is checked with `isBrandLogo`; a team with neither
  logo left is not in the answer.
- **Kept on the client** (`teamLogoStore(host)`): one store per `TeamsHost` (a `WeakMap`), holding
  `Map<teamId, { light, dark }>`. `load()` asks `host.teamLogos()` once (a second call while it runs or after it is
  answered does nothing); `refresh()` asks again; `set(teamId, logos)` lays a saved kit's logos over the kept ones.
  `useTeamLogo(teamId)` reads it through `useSyncExternalStore` and calls `load()` once on mount, so every icon shares
  the one request. `TeamsProvider`'s `changed()` (a team made, joined or left) calls `refresh()`; `TeamBrandTab`'s save
  calls `set()`. A failed read keeps nothing and answers the glyph; the next `refresh()` tries again.
- **Off the first load**: the store and `TeamLogo` sit in their own chunk. The sidebar's team row and the rail's team
  entry draw `LazyTeamPicture` (`teams/lazy-team-logo.tsx`), which shows the glyph until the chunk and the logos are in;
  `changed()` reaches the store by `import()`. /explorer's first-load budget holds without them
  (`teams/team-logo-lazy-load.test.ts` fails on a static import).
- **Reset All Settings** deletes `WHERE owner_id = ? AND scope NOT LIKE 'brand-kit%'`.
- **Closing an account**: `deleteSettings` already deletes every row of the owner.

## Interfaces and contracts

`parseBrandKit(value: unknown): BrandKit | null`: null for anything not an object. Name: a string, trimmed, cut to
`BRAND_KIT_NAME_MAX` (60); else `''`. Logos: each a string matching `^data:image/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$`
and at most `BRAND_LOGO_MAX_CHARS` (15 000), else null; the check walks the base64 once (no regex over the whole).
Colours: an array; each entry an object whose `hex` is `#rrggbb` (kept lower case) with a name (trimmed, cut to 24,
else the role's label) and a role from the list (else `other`); at most `BRAND_COLOURS_MAX` (10) kept, in order.
Fonts: each an id `^[a-z0-9-]{1,40}$`, else `inter`. `startBranded`: `true` only for `true`.

`TeamsHost.teamLogos?(signal?): Promise<Record<string, TeamLogos>>` where `TeamLogos = { light: string | null; dark:
string | null }`, read through `isBrandLogo` on the client too. `teamLogoFor(logos, dark)`: the dark logo in dark mode
when set, else the light; the light in light mode, else the dark; with the ground it was made for (`'light' | 'dark'`).

The routes answer as the spec's table. `brand_kit_invalid` (400), `brand_kit_too_large` (413), `admin_only` (403),
`not_found` (404).

## Data and persistence

Rows in `settings` (0003_settings.sql), checked by its `settings_object` and `settings_size` checks: the kit row's
`prefs` is the kit's JSON without logos (`{ name, colours, fonts, startBranded }`, under 2 KB at its limits); a logo
row's is `{ "url": … }`, under 15.1 KB. No migration. Every value is the owner's own content: none is a secret.

## Errors and edge cases

- A kit row with bad JSON in a field: `parseBrandKit` drops the field, never the kit.
- A logo row without a kit row: ignored (no kit).
- Two admins saving at once: the last batch wins whole (each save writes every row).
- A team deleted between the read and a save: `getMembership` finds no team, `404`.

## Security and trust

Owners are built by the server (`brandKitOwner`) from the session's account or a team the actor is in, never from the
body. A logo is only ever a raster data URL (no SVG, no URL), so a kit can't make a page fetch anything or run script;
the apps draw it as an `<img>` or an image element.

## Performance and limits

One read is one query on the primary key prefix; the team logos are one query, each team's rows found on the primary
key, and at most 50 teams × 2 logos × 15 000 characters (about 1.5 MB at the very worst, a few KB for a typical
person), read once per page; one save is at most four statements in one batch. The body cap
(`BRAND_KIT_BODY_MAX`, 48 KB) bounds what is parsed. `parseBrandKit` is linear in its input.

## Testing

`packages/settings/src/brand-kit.test.ts` (the parser, every rule and a 40 000-character worst case in CPU time);
`liveworkspace/apps/accounts/src/brand-kit.test.ts` (read, save, delete, the team rules, the reset keeping the kit, the
team delete taking it, the size refusals); `packages/settings-ui/src/brand-kit/*.test.tsx` (the editor's states, the
draft, the logo fitting); `packages/explorer/src/teams/page/team-brand-tab.test.tsx` (the tab for an admin and a
member, and a save updating the kept logo); `packages/explorer/src/teams/team-logos.test.tsx` (one request shared by
every icon, refresh, set, a failed read, the light and dark choice, the glyph without a logo, the sidebar row and the
rail entry wearing it).

## Constants and configuration

| Constant                | Value   | Why                                          |
| ----------------------- | ------- | -------------------------------------------- |
| `BRAND_KIT_NAME_MAX`    | 60      | a long company name                          |
| `BRAND_COLOUR_NAME_MAX` | 24      | a swatch's caption                           |
| `BRAND_COLOURS_MAX`     | 10      | a brand's palette, two rows of five          |
| `BRAND_LOGO_MAX_CHARS`  | 15 000  | under the row's 16 KB with its JSON          |
| `BRAND_KIT_BODY_MAX`    | 49 152  | two logos, the kit and its JSON, with room   |
| `LOGO_BOX`              | 480×240 | a logo's largest drawn size on a page, at 2x |
