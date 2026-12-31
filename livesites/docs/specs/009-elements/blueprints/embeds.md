# Embeds: blueprint

Derived from [YouTube video element](../youtube-video.md), extended by
[More than YouTube](../embed-providers.md) and [The Website embed](../website-embed.md). The spec
decides; this file only adds engineering precision. Defaults applied where the spec is silent are
ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `Dn`.

Scope, by file:

| File                                                  | Role                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| `../packages/model-core/src/youtube.ts`               | `youtubeVideoId`, the URL builders, `createEmbedTargetFor`, provider tables     |
| `packages/design/src/youtube.ts`                      | `embedTargetFor`: the shared rules bound to the host Figma is told, `livesites` |
| `packages/design/src/element-types.ts`                | `VideoElement`                                                                  |
| `../packages/design-model/src/factories.ts`           | `createVideo`: 480×270, `aspectLocked`, optional `embedProvider`                |
| `../packages/design-model/src/element-union.ts`       | `isBoxed` includes `video`                                                      |
| `../packages/design-model/src/colors.ts`              | Default fill / stroke / text, `supportsColours`, paper-independent ink          |
| `../packages/design-model/src/themes.ts`              | `THEME_COLOUR_FIELDS.video` is empty                                            |
| `../packages/element-model/src/shadow.ts`             | `supportsShadow` includes `video`                                               |
| `../packages/design-model/src/validate.ts`            | `ELEMENT_TYPES` has `video`; `embedProvider` must be in `EMBED_PROVIDERS`       |
| `../packages/design-model/src/svg-render-describe.ts` | Headless export: the generic rect branch [QC2]                                  |
| `../packages/ui/src/Tooltip.tsx`                      | `Tooltip`: names each player control button                                     |

## Domain and naming

| Term          | Identifier                                        | Meaning                                                         |
| ------------- | ------------------------------------------------- | --------------------------------------------------------------- |
| Embed         | `VideoElement`, `type: 'video'`                   | The element; the persisted kind stays `video`, the name "Embed" |
| Embed link    | `element.link` with `kind: 'url'`                 | The one source of truth for what the embed shows                |
| Provider      | `EmbedProvider` (`EMBED_PROVIDERS`)               | `youtube`, `vimeo`, `loom`, `figma`, `gdocs`, `website`         |
| Provider hint | `VideoElement.embedProvider`                      | The tile the embed was created from; names copy only            |
| Embed target  | `EmbedTarget`                                     | `embedTargetFor(url)`: provider, iframe URL, poster, label      |
| Video id      | `youtubeVideoId(url)`                             | 11 chars of `[A-Za-z0-9_-]`; derived, never stored              |
| Poster        | `EmbedTarget.posterUrl`, `youtubePosterUrl(id)`   | YouTube's `hqdefault.jpg`; no other provider has one            |
| Website label | `EmbedTarget.label` when `provider === 'website'` | The host with `www.` stripped                                   |

Banned synonyms: "video" for the element in user-facing copy (say embed; `video` is the persisted
kind and the telemetry token only), "iframe element", "frame" for the element (a frame is a shape
kind), "thumbnail" for the poster, "provider field" (there is only the hint).

## Behaviour and state

### Resolving a link: `embedTargetFor(url)`

1. **YouTube first.** `youtubeVideoId(url)`; an id returns `provider: 'youtube'`,
   `embedUrl = youtubeEmbedUrl(id)`, `posterUrl = youtubePosterUrl(id)`, `label: 'YouTube'`.
2. **Parse.** Empty or unparseable (`new URL(url.trim())` throws) returns `null`.
3. **Scheme.** Protocol other than `http:` / `https:` returns `null`, before any host check.
4. **Host.** `hostname`, lower-cased, one leading `www.` stripped. Exact comparison only.
5. **YouTube host without an id** returns `null` [QC1].
6. **Vimeo** (`vimeo.com`, `player.vimeo.com`): path matches `VIMEO_ID` →
   `https://player.vimeo.com/video/<id>`; otherwise `null` [QC8].
7. **Loom** (`loom.com`): path matches `LOOM_ID` → `https://www.loom.com/embed/<id>`; otherwise
   `null` [QC8].
8. **Figma** (`figma.com`, `figma.site`): always →
   `https://www.figma.com/embed?embed_host=livesites&url=<encodeURIComponent(parsed)>` [QC8].
9. **Google** (`docs.google.com`): path must start `/site/`, `/spreadsheets/` or
   `/presentation/`, else `null`. A trailing `/edit` or `/view` with anything after it becomes
   `/preview`; a URL with neither passes through unchanged (D69) [QC8].
10. **Website.** Any other host returns `provider: 'website'`, `embedUrl = parsed.toString()` (the
    WHATWG serialisation) and `label = host || 'Website'` (D68) [QC8] [QC10].

### `youtubeVideoId(url)`

1. Empty, unparseable or non-`http(s)` → `null`.
2. Host in `SHORT_HOSTS` → the first path segment if it matches `VIDEO_ID`.
3. Host not in `YOUTUBE_HOSTS` → `null`.
4. `?v=` present → that value if it matches `VIDEO_ID` (checked before the path).
5. First path segment (case-insensitive) in `ID_BEARING_PREFIXES` → the second segment if valid.
6. Otherwise `null`. The id keeps its case.

## Interfaces and contracts

```ts
export const EMBED_PROVIDERS = ['youtube', 'vimeo', 'loom', 'figma', 'gdocs', 'website'] as const;
export type EmbedProvider = (typeof EMBED_PROVIDERS)[number];
export const EMBED_PROVIDER_LABEL: Record<EmbedProvider, string>;
export const EMBED_PROVIDER_HINT: Record<EmbedProvider, string>;
export type EmbedTarget = {
  provider: EmbedProvider;
  embedUrl: string; // the iframe src once the user presses play / load
  posterUrl?: string; // YouTube only
  label: string; // chip / iframe title; the host for a website
};
export function youtubeVideoId(url: string | undefined | null): string | null;
export function youtubePosterUrl(videoId: string): string;
export function youtubeEmbedUrl(videoId: string): string;
export function embedTargetFor(url: string | undefined | null): EmbedTarget | null;
export function createVideo(x: number, y: number, provider?: EmbedProvider): VideoElement;
```

The parser functions never throw; every rejection is `null`. `validate.ts` rejects an element whose
`embedProvider` is present and not in `EMBED_PROVIDERS` (the whole element fails validation). The
link itself is not validated there; `embedTargetFor` is the gate before any iframe.

The iframe contract:

| Attribute        | Value                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src`            | `target.embedUrl`                                                                                                        |
| `title`          | `` `${target.label} embed` ``                                                                                            |
| `allow`          | `accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share` (D64) [QC5]        |
| `sandbox`        | website: `allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox`; others: absent [QC4] |
| `referrerPolicy` | unset, the browser default (D65)                                                                                         |

## Data and persistence

| Field                                                                                          | Class                    | Notes                                                       |
| ---------------------------------------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------- |
| `link`                                                                                         | persisted, authoritative | `{ kind: 'url', url }`; stored as `normaliseUrl` returns it |
| `embedProvider`                                                                                | persisted, hint          | Optional; closed set; never read by `embedTargetFor`        |
| `aspectLocked`                                                                                 | persisted                | `true` from `createVideo`; user-toggleable [QC3]            |
| geometry, colours, `shadow`, `opacity`, `rotation`, `label`, `note`, `commentThread`, `action` | persisted                | Everyday boxed fields                                       |
| video id, provider, `EmbedTarget`                                                              | derived                  | Recomputed each render from `link`; never stored            |
| `playing`, `controls`, `failed`                                                                | ephemeral                | Per viewer, per mount; never persisted or synced (D59)      |

No migration: the kind `video` and every field are unchanged; a site with no `embedProvider`
renders the generic empty-state copy. JSON export round-trips through `validate.ts`.

## Errors and edge cases

| #   | Case                                                 | Handling                                                                       |
| --- | ---------------------------------------------------- | ------------------------------------------------------------------------------ |
| E1  | No link                                              | `empty` state                                                                  |
| E2  | Non-`http(s)` link (import, API, MCP)                | `embedTargetFor` → `null`; `unembeddable`; never reaches an iframe             |
| E3  | Known provider host, malformed path                  | `null` (Vimeo, Loom, Google non-doc paths) → `unembeddable`                    |
| E4  | YouTube host that is not a video (playlist, channel) | Resolves as a `website` today; `null` under [QC1]                              |
| E5  | Lookalike host (`evil-vimeo.com`)                    | `website`, labelled with its own host                                          |
| E6  | Link changed while playing                           | Player torn down (D60)                                                         |
| E7  | Link removed                                         | `empty` state                                                                  |
| E9  | Site refuses framing (XFO / `frame-ancestors`)       | Undetectable; a website embed always offers **Open in a new tab**              |
| E10 | `http:` website on an `https:` editor                | Browser blocks mixed content; the no-load notice and new-tab link apply [QC10] |
| E11 | Website pointing at the editor's own origin          | Framed with `allow-scripts allow-same-origin` [QC4]                            |
| E13 | Aspect lock toggled off, or format-painted size      | Ratio can leave 16:9 [QC3]                                                     |
| E14 | Unknown `embedProvider` on import                    | Element rejected by `validate.ts`                                              |
| E15 | Google URL without `/edit` or `/view`                | Passed through unchanged (D69)                                                 |
| E16 | Poster 404 or offline                                | Broken image under the play badge; no fallback (D66)                           |

## Security and trust

- **Trust boundary.** The link arrives from any writer: the editor, JSON import, the API, MCP.
  `validate.ts` does not check it; `embedTargetFor` is the gate (I4), refusing every non-`http(s)`
  scheme before any host logic, so `javascript:` and `data:` never reach an iframe.
- **Host spoofing.** Providers match exact hosts after one `www.` strip; a lookalike can only ever
  be a `website`, never wear a provider's name or skip the sandbox.
- **Sandbox.** A website iframe lacks `allow-top-navigation`, so it cannot navigate the editor tab.
  `allow-same-origin` is safe only while the framed origin differs from the editor's [QC4].
- **Named providers** carry no sandbox; their `embedUrl` is always built from a fixed host plus a
  pattern-checked id (YouTube, Vimeo, Loom), the encoded original (Figma), or the original on
  `docs.google.com` (Google).
- **Feature policy.** The `allow` list is shared by every provider, websites included [QC5].
- **Privacy.** On open, only the YouTube poster is fetched (`i.ytimg.com`, cookieless). The player
  uses `youtube-nocookie.com`. No third-party request goes out beyond that until a press.

## Performance and limits

- Per embed on open: at most one image request (YouTube `hqdefault`, 480×360), eager (D66).
- A loaded player costs a full third-party page (a YouTube player pulls over 1 MB of script). No
  cap on concurrently playing embeds (D67).
- One `setTimeout` per playing embed, cleared on load, stop, `src` change or unmount.

## Testing

| Rule                                                                                              | Test                                                                | File                                                           |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------- |
| Every YouTube URL form and host                                                                   | watch, other params, youtu.be, embed/shorts/live/v, alternate hosts | `../packages/model-core/src/youtube.test.ts`                   |
| Host case-insensitive, id case-sensitive                                                          | `is case-insensitive about the host but not the id`                 | `youtube.test.ts`                                              |
| `?v=` only on a YouTube host; lookalikes refused                                                  | two `returns null` cases                                            | `youtube.test.ts`                                              |
| Id is exactly 11 URL-safe chars                                                                   | wrong length or alphabet                                            | `youtube.test.ts`                                              |
| Dangerous schemes refused                                                                         | `javascript:` / `data:` for both parsers                            | `youtube.test.ts`                                              |
| Poster on `i.ytimg.com`, player on no-cookie with autoplay                                        | `url builders`                                                      | `youtube.test.ts`                                              |
| Vimeo, Loom, Figma, Google resolution                                                             | one test each                                                       | `youtube.test.ts`                                              |
| Google Form is not a site                                                                         | `returns null for a Google host that is not an embeddable doc`      | `youtube.test.ts`                                              |
| Website catch-all, host label, no poster                                                          | `treats any other http(s) host as a plain website embed`            | `youtube.test.ts`                                              |
| Lookalike is a website, never the provider                                                        | `does not mistake a lookalike host ...`                             | `youtube.test.ts`                                              |
| Malformed known-provider link is `null`                                                           | `still refuses a malformed link ...` (Vimeo, Google only) [QC1]     | `youtube.test.ts`                                              |
| `video` is in the element vocabulary                                                              | vocabulary fixture                                                  | `../packages/design-model/src/element-type-vocabulary.test.ts` |
| Pointer-inert iframe; sandbox on website only; controls; load card; empty and unembeddable states | none (GC2)                                                          | none                                                           |
| `reset()` clears the verdict                                                                      | none (GC3)                                                          | none                                                           |
| Picker: URL only, validated as typed and at commit, on normalised URL                             | none (GC4)                                                          | none                                                           |
| `createVideo` 480×270 locked; `embedProvider` closed set                                          | none (GC6)                                                          | none                                                           |
| Export representation                                                                             | none [QC2] (GC10)                                                   | none                                                           |

## Constants and configuration

| Name                  | Value                                                                                     | Provenance / safe range                                  |
| --------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `VIDEO_ID`            | `/^[A-Za-z0-9_-]{11}$/`                                                                   | YouTube id format; fixed                                 |
| `YOUTUBE_HOSTS`       | `youtube.com`, `www.`, `m.`, `music.`, `youtube-nocookie.com`, `www.youtube-nocookie.com` | Hosts people paste; extend only with YouTube-owned hosts |
| `SHORT_HOSTS`         | `youtu.be`, `www.youtu.be`                                                                | Share links                                              |
| `ID_BEARING_PREFIXES` | `embed`, `shorts`, `live`, `v`                                                            | Path forms carrying the id next [QC8]                    |
| `VIMEO_ID`            | `/^\/(?:video\/)?(\d{6,})/`                                                               | Vimeo numeric ids; minimum 6 digits [QC8]                |
| `LOOM_ID`             | `/^\/(?:share\|embed)\/([A-Za-z0-9]{16,})/`                                               | Loom share ids; minimum 16 chars [QC8]                   |
| `EMBED_PROVIDERS`     | `youtube`, `vimeo`, `loom`, `figma`, `gdocs`, `website`                                   | Closed set; validated on write                           |
| `createVideo` size    | 480 × 270 (inline literals)                                                               | A true 16:9; any 16:9 pair                               |
| Poster variant        | `hqdefault.jpg`                                                                           | Exists for every video, unlike `maxresdefault`           |
| Player query          | `autoplay=1&rel=0`                                                                        | `youtubeEmbedUrl` [QC8]                                  |
| Figma `embed_host`    | `livesites`                                                                               | `embedTargetFor` [QC8]                                   |
| Website sandbox       | see the iframe contract                                                                   | Never add `allow-top-navigation`                         |

## Assets and external resources

| Resource                              | Source                                        | Licence / terms             | Loaded                       |
| ------------------------------------- | --------------------------------------------- | --------------------------- | ---------------------------- |
| YouTube poster                        | `https://i.ytimg.com/vi/<id>/hqdefault.jpg`   | YouTube Terms of Service    | On render of a YouTube embed |
| YouTube player                        | `https://www.youtube-nocookie.com/embed/<id>` | YouTube API Terms           | On play                      |
| Vimeo / Loom / Figma / Google players | provider embed URLs above                     | Each provider's embed terms | On **Load embed**            |
