# Video and embeds

A page can hold a **video** a visitor plays, and an **embed**: another website, or a live file from our own apps
(Work Tracker 2108, Work Tracker 2110). Both sit where a picture sits, so both are a **mode of a picture**
(`image`), never a node of their own: a picture's switch reads **Picture, Video, Embed**, and changing it keeps the
picture's place, shape and corners. The Section Library's **Media** group holds sections built round one.

Maps are on hold (they cost money): there is no map, and nothing here offers one.

## The model

`packages/design/src/site/media.ts` holds the types and `media-links.ts` the links. A picture carries:

- `media`: `video` or `embed`; absent, it is a picture. The other modes' settings are kept, unshown, as a
  background's are (`bgMedia`), so switching back loses nothing.
- `video`: `{ url, title?, poster?, length?, start?, own?, large?, captionsOn?, captions? }`. `url` is the link as the
  person gave it, in its one canonical form. The provider and the id are read from it each time, never stored: the
  link is the truth. `poster` is the still the provider names; `own` shows the picture's own `src` or `art` instead
  (Still Picture: From the Video or My Own). `length` and `start` are whole seconds. `large` opens it over the page.
  `captionsOn` asks a YouTube or Vimeo player for captions from the start; `captions` is a link to a WebVTT file for a
  video file.
- `embed`, one of:
  - a **website**, `{ kind: 'web', url, title?, poster?, load?, button?, bar?, own?, large? }`;
  - a **file**, `{ kind: 'file', app, itemId, code, title?, name?, tab?, poster?, load?, bar?, own?, large? }`. `code` is its
    site link's (below), never an editing link's. `title` is only ever what a person typed for it. `name` and `poster` are
    the file's own, kept for the editor's drawing alone: a build never reads them ("What the page carries of a file");
  - a **link card**, `{ kind: 'card', url, title?, line?, poster?, own? }`, for a website that refuses to be embedded and
    for a livehuddle Space.
- `mediaHeight`: an embed's height in px, 160 to 1600. It may differ at Tablet and Phone, as any look may; absent, the
  picture's Shape sets it, and never under 420 px on a phone, where a wide shape would be a letterbox.
- `mediaLook`: how a layout dresses it (`window`, `cover`, `wash`, `row`, `card`, `column`). A layout sets it, so a swap
  changes it.
- A group's `over`: its children lie over each other, centred (words over a film).

`media`, `video` and `embed` are the same at every size (Desktop's), as a background's picture is.

**Older sites and older editors.** Every field is optional, so an older site reads as it did. An older editor reads a
video as the picture it stands in, in its place: nothing disappears. It never loses one either: a save sends only the
sections it changed (`siteSteps`), and the Stale Builds check has an open older editor reload after a deploy. A
node type of its own would have been dropped by an older editor's reader, which is why this is a mode. The site format
number does not change, as for any new optional field.

## Which links work

Links are read by the URL parser and then left to right, never by a pattern with a repeat inside a repeat.

| Link                                                                                      | Is                                                                                                     |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `youtube.com/watch?v=`, `youtu.be/`, `/shorts/`, `/live/`, `/embed/`                      | A YouTube video: an id of exactly 11                                                                   |
| `vimeo.com/<id>`, `/<id>/<hash>`, `player.vimeo.com/video/<id>`, a channel's or a group's | A Vimeo video                                                                                          |
| An `https` address whose path ends `.mp4`, `.m4v` or `.webm`                              | A video file                                                                                           |
| Anything else in Add a Video                                                              | Refused: "That isn't a video link. Paste one from YouTube or Vimeo, or a link to an MP4 or WebM file." |

Uploading a video file is left out: the media service takes pictures and PDFs only.

**Which websites** may be embedded: any public `https` website, but

- one whose name looks like another company's sign-in page (the free address rule, "Names that look like someone
  else's", [Abuse](../040-publishing/abuse.md)), read over its whole hostname;
- an address with a user name or password in it, a port of its own, an IP address or an internal name;
- our own apps and sites, which are embedded as a file (below), never as a website, so a page can't frame an editor.

A website that says it may not be framed (`X-Frame-Options`, or a `frame-ancestors` that does not let every site in) is
found when its link is pasted, and again at each publish: "This website doesn't let other sites show it. You can add a
link card instead." It then publishes as a link card. A link card shows the website's picture whole, in the frame of a
[share picture](section-library.md#a-links-share-picture), and as words alone when it can't be fetched.

**Which of our files**: files from livediagram, liveplanner, livedocuments, livedesign and liveknowledge, the apps that serve a read-only embed. A
livehuddle Space is a place people meet, not a file to read, and serves none, so it gets a link card.

## Embed or connected section

A [connected section](../050-connected-content/connected-content.md) draws a file's content as part of the page, in the
site's Style, as it was at the last publish, and search engines read it. An embed shows the file itself, in its own look,
as it is when the visitor opens the page. Use a connected section for words and pictures that belong to the page, and
an embed for a plan or a canvas people should see at work.

"Live" means as the file is now: the visitor's page asks for it as it loads. It does not stream changes while it
is open, because the realtime room carries comments and presence, which a site's visitor never sees (below).

## Our own files: who sees what

- **A site link.** Embedding a file makes one **site link** on it: a share link, always at the view level, that
  belongs to the site (`share_links.site_id`, [the index's contracts](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md)
  "A site's link"). Making one needs someone allowed to share the file (its owner, or a member of its space), checked
  by the index; anyone else is told "Ask someone who can share this file to add it."
- **Only what was chosen.** This Tab Only (the default when a tab was picked) scopes the link to that tab, and the
  server refuses every other. All Tabs opens the whole file.
- **Never comments.** A site link is a content-only pass: the file's app answers it as it answers a Community post's
  link, with comments, comment authors, assignees and mentions taken out on the server, and never lets it in the
  realtime room. It can't be used to copy the file, or to find the file in Shared With Me.
- **It says so first.** The window's line is "Publishing lets every visitor see it, for looking only.", short enough
  to be read whole on a phone, and the settings keep a note, "Anyone who visits the site can see this file.", with
  **Stop Sharing**, which removes the link at once, on the live site too.
- **A share password or a sign-in rule** on the file closes its site link, as it does a Community post's. The person
  is told when they add it, and again at a publish.
- **Gone.** A file that is deleted, archived, or no longer shared opens nothing. At a publish the page is built with
  the message in its place; on a live page the app's frame says so to the page, which shows it: "This isn't available
  any more", "What was here has been moved or is no longer shared." No name and no picture of the file stays with it. A
  live page finds out the next time it is loaded, with no press and no publish ("What the page carries of a file").
- **At a publish** every file's link is asked for again. One that is not a site link for that same file at the view
  level stops the publish ("The link to Launch Plan isn't one for this site. Choose the file again."), so an editing
  link can never reach a page, whoever wrote the site's data.
- **A copy of a site**, whoever makes it, and a site read through a Community post carry no site link and no picture of
  the file (`withoutFileLinks`): a link is one site's own. Its files read as gone until they are chosen again.
- **Taking an embed off a page** leaves its link in the file's Share, as On a Website, since another page may use it.
  Stop Sharing ends it.

### What the page carries of a file

A published page is a set of files that stays as it was built, so it carries **nothing of the file itself**: only the
app's name ("A plan from liveplanner"), the title a person typed for it, if they did, and the site link's code. The
file's name and its still picture are asked for as the visitor gets near, at the site's own address:

| Address               | Answers                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------- |
| `/_file/<code>`       | `{ "name": "Launch Plan" }`, or `{ "gone": true }`. `no-store`                               |
| `/_file/<code>/still` | The file's picture now, or `404`. `public, max-age=30`; anything but a picture is `no-store` |

Both take `?tab=<id>` when one tab was chosen. The host passes them to the livesites api (`GET /api/site-file`), which
asks the index what the link opens **each time**. It is **gone** unless the link is this very site's, at the view level,
to a file that is there: never made, stopped, another site's, an editing link, a deleted or archived file, a password or
a sign-in rule added since, and a tab the link no longer reaches (moved to another tab, or the tab deleted) all give the
one same answer, so nothing can be told from it or listed with it. A link opened up to every tab still reaches the tab chosen.

- **The picture** is the platform's preview of the file as a site's visitor may see it
  ([Previews](../../../../liveworkspace/docs/specs/006-media/previews.md) "A site's link"): no comment, comment count or
  marker, vote or person. It is never copied into the site's pictures. One over 500 KB is sent as the file's share card
  instead, so a page of photographs costs a visitor no more than a picture.
- **The script** asks `/_file/<code>` once for each embed as it comes within 400 px, in every layout and with every Loads and
  Opens, on free addresses too. On `gone` it shows the message in the embed's place, and takes the link off any button
  beside it. A name goes where "A plan from liveplanner" stood, unless a title was typed.
- **Not reached is not gone.** Only the index's own no is. When the app, the index or the network is slow, failing or over a limit, the page keeps its
  quiet cover and its link to open the file, and says nothing about it.
- **Without script** the picture shows while the file is shared, and nothing in its place after. The words stay the
  app's, and the link opens the app's own page, which says the file is no longer shared.
- An owner's own picture and typed title are theirs, so they are in the page. They leave with the message all the same.
- **What a cache can still hold.** The page's HTML never held the name or the picture, so no copy of it can. A browser may keep
  the picture for 30 seconds after it was fetched, and nothing of ours keeps it at Cloudflare's edge. The name is never
  kept. A tab that is open already keeps what it shows until it is loaded again. A tab deleted from inside a file is known
  within about a minute, when the app tells the index of the change.
- 300 of these a minute for one network; past that the page keeps its cover, as when the app can't be reached.

## What loads, and when

Nothing is asked of YouTube, Vimeo or a website before a visitor presses. Their stills are copied to the site at the
publish and served from its own address, as pictures are. A file of ours is never copied ("What the page carries of a file").

|                   | Before                                                              | Loads                                              |
| ----------------- | ------------------------------------------------------------------- | -------------------------------------------------- |
| YouTube and Vimeo | The still, a play disc, a label                                     | On a press                                         |
| A video file      | The same; the file is the site's own copy                           | On a press (`preload="none"`)                      |
| A website         | A cover, a button, "From tablebell.example, which may set cookies." | On a press, or As It Nears                         |
| Our own file      | Quiet grey blocks                                                   | As the visitor gets near (400 px), or When Pressed |

In the Cover layout our own file waits for a press unless its owner chooses As It Nears. One that opens large (File
Shelf, or set to) is never loading: it keeps its cover, with no grey blocks.

One of our own files shows once its app says it has opened (`liveworkspace:embed-ready`, posted by the shared embed
chrome), since a frame's own `load` comes for an app's error page too. After 10 seconds with no word the cover comes back in
place of the blocks, its button now a link to the file's own page; the file still shows if it opens after that.

An owner may change Loads for an embed, never for a video: a video never plays by itself. One small script does it all
(`site-build/src/media/script.ts`, about 8 KB, under 3.5 KB gzipped), on a page that has one and no other. Without script every video and
embed is a link that opens in a new tab.

### Free addresses

A free address shares its host with the editor, so its pages are sandboxed with an origin of their own, and a frame
inside one inherits that ([Hosting](../040-publishing/hosting.md) "Headers"). The sandbox is not loosened. In it:

- **YouTube and Vimeo** players stay blank. The label reads "Watch on YouTube" with an outward arrow, and a press opens
  a new tab.
- **Websites** run as an origin of their own there, with no cookies or storage, which breaks a booking page. A press
  opens a new tab.
- **Our own files** can't run there either. An app's page keeps its session and offline copies in the browser's
  storage, which throws for such an origin; its index calls answer no other origin; its fonts are refused. A press opens
  the file's read-only page in a new tab.
- **Video files** play in place, as they are the site's own.

The free address's policy therefore names no frame at all. The same build serves both kinds of address; the script reads
which it is on (`self.origin` is `null` in a sandbox). The editor says so under a video and an embed: "On a free
address this opens in a new tab. On your own domain it plays here."

## Containment

- **The page's policy** names only the origins that page uses (`frame-src`), worked out from the parsed site, not from
  text: `https://www.youtube-nocookie.com`, `https://player.vimeo.com`, each website's own origin, each of our apps'.
  It is kept with the page's file, and the host lets through only what is also on the site's list (below). A page with
  no frame has no `frame-src`.
- **Every frame is sandboxed**, and none may move the page (`allow-top-navigation` is never given):

  | Frame          | `sandbox`                                                                     | Why                                                                    |
  | -------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
  | YouTube, Vimeo | `allow-scripts allow-same-origin allow-presentation`                          | Players need their own origin's storage. No pop-ups: they play without |
  | A website      | `allow-scripts allow-same-origin allow-forms`                                 | A booking page is a form. No pop-ups; Open under it goes there         |
  | Our own files  | `allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox` | A link inside a document opens a new tab, which is the only way it can |

  `allow-same-origin` gives a frame its **own** origin, never the page's: a site can't embed itself, and the host
  refuses to be framed.

- Camera, microphone, location and payment are never passed on. A video may use full screen, picture in picture and
  protected playback; a website and a file, full screen.
- A link out is `rel="noopener noreferrer"`.

## Checks and reports

- A website's address goes through the checks a link does, and the name rule above, at each publish.
- The registry keeps the origins the live build frames (`frame_origins`), set when it goes live. A moderator reading a
  site sees them, a report email lists them, and the host drops from a page's policy any origin that is not on the list.

## Layouts

The **Media** group on the category bar, after Content, holds **Video** and **Embed**. Each wears the site's Style and
stacks to one column on a phone. A section's Template swaps them, keeping the film or embed, its settings and the words.

| Video        | Is                                                                                                                   |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| Stage        | Words centred above, the film across the page, buttons centred under it                                              |
| Beside Words | The film on the left, about 58%; heading, title, line and buttons on the right                                       |
| Accent Panel | Words on an accent panel, joined edge to edge to the film on its right                                               |
| Chapters     | The film beside a ruled list: a time in the accent, a title, a line. Pressing one plays from there                   |
| Full Bleed   | The still fills the band under a dark wash: small heading, play disc, large title, "Play The Trailer · Vimeo · 2:14" |
| Tall Clips   | Upright 9:16 clips, four in a row, a title under each; a swipe on a phone                                            |
| Playlist     | One large player with its title and line; the others as small rows. Pressing one puts it in the player               |
| Episodes     | Ruled rows: a still, "01 · 82 MIN", a title and a line                                                               |

| Embed          | Is                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------- |
| Full Width     | Words above on the left, the embed across the page                                       |
| Beside Words   | Words and buttons on the left; the embed on the right, about 60%                         |
| Browser Window | On a tinted band, words centred; the embed in a drawn window whose bar shows its address |
| Accent Panel   | A rounded accent panel: words, three numbered steps, the embed on the right              |
| Tabs           | Words centred, a row of pills naming several embeds, one shown at a time                 |
| Cover          | Words centred, a softened cover with one accent button; it opens in place, on a press    |
| File Shelf     | Live files as three cards; each opens large over the page                                |
| Reading Column | One narrow centred column, "Open Book a Table in its own tab" under it                   |

In the editor every tab's embed shows, one under another, each under its pill, so each can be selected, and so does
Preview, whose frame runs no script: there every film and embed is a link to a new tab. The site shows one at a time.

A film less than 200 px tall, and an embed less than 260 px tall, open large whatever their setting: a small still in a
row is no size to watch at.

## The states

**A film**: the still with a round accent play disc in the centre and a small label bottom left ("YouTube · 4:12");
starting, the disc turns (still under reduced motion); playing, the provider's own player and captions, or the browser's
for a file; removed or private, a muted panel, "This video isn't available", "It may have been removed or made
private.", with the words and buttons round it still working.

**Nothing chosen yet**: the editor says Add a Video or Add an Embed on it; a published page shows the plain picture.

**An embed** has a bar under it: its icon, its name, "Live" with a dot for a file or the website's domain, and Open in
liveplanner, or Open, with an outward arrow. Name and Open Link turns the bar off. Its states: before a press; opened;
a file loading; live; a link card; gone.

A provider says a video is gone at a publish (its `oembed` answers 404, or YouTube's 403), which builds the panel and
warns; on a live page YouTube's and Vimeo's players say so by message. A YouTube video whose owner turned embedding off
(401) keeps "Watch on YouTube" on every address.

## Accessibility

- A play control is a link that becomes a button where it plays in place: Enter and Space both press it. Its name is
  "Play <title>", with "opens in a new tab" where it does.
- Every frame has a `title`: the film's or the embed's. A missing one warns at a publish, except a file's, whose name
  is asked for.
- Focus goes to the player as it opens in place. Opens Large is a modal `<dialog>` whose focus stays on Close, since a
  player that held it would keep Escape to itself: Escape and Close shut it and put focus back.
- Tabs are a `tablist` with arrow keys. The gone message is a `status`.

## In the editor

- **Adding**: from the Section Library, or by selecting any picture in any section and choosing Video or Embed.
- **Add a Video**: "Paste a link from YouTube or Vimeo, or to an MP4 or WebM file.", the field, a row of what was found,
  Cancel and Add Video.
- **Add an Embed**: a web address with a row of what was found ("tablebell.example works inside your page."), "or", then
  **Choose One of My Files**, the platform's Embed File window. A pasted link to one of our own files is read as that file.
- **A file's drawing** in the editor shows the name and picture it had when it was chosen, which only the site's own people
  see. The Title field is empty until one is typed, with the file's name as its hint.
- **Settings**, video: the still with its source, title and length, Replace and Remove; Title; Still Picture; When Played,
  In Place or Opens Large; a fold, Start, Captions and Length. Embed: what it is, Replace and Remove; Title; Loads; a
  website's button words; a file's Tabs; Name and Open Link; Height. A website also carries "This website may set its
  own cookies when it opens."
- What was found comes from `GET /api/site-media?url=`, for an Editor signed in or a guest, limited per network. It
  reads only through the platform's guarded fetches.

## AI tools

`set_media` in an agent's site changes adds or changes a video or an embed on a picture, or on a new Media section
([Site for agents](../024-agents/site-for-agents.md)). It takes a link and reads it by the rules above. For one of our own
files it takes the file's link and needs `make_public: true`, said in as many words, and the person it acts for must
be allowed to share it: the index makes the site link as them. The site's AI (Describe It) never makes one.

- **One link, used again.** Adding a file the site already holds with the same tab choice, by an agent or in Embed File,
  keeps that site link if it still stands, instead of making another. Who may add it, and `make_public`, are asked as
  for a new one.

## Share roles

Only an Editor adds, changes or removes a video or an embed, or stops sharing a file. A Participant and a Viewer see them.

## Limits

12 video files a site, backgrounds included, 25 MB each; a captions file 512 KB. 40 different websites and files on one
page; a page past it stops the publish. A title 200 characters, a link 2,000.

## Telemetry

`Element·Added·SiteVideo` and `Element·Added·SiteEmbed`, once each time one is added. Never the link, the provider or the app.
