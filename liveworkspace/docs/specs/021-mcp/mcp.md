# One AI connection

One MCP server for every app with an MCP of its own (livediagram, liveplanner, livedocuments, livedesign,
liveknowledge, livesites, livemanage), behind one OAuth consent and one token (Work Tracker 1370). livehuddle has no MCP, so it has
no tools here. livesites joined at its launch, after the fold, so it never had an MCP address of its own
([livesites's registration](../../../../livesites/docs/specs/016-platform/platform-registration.md#launch)), and
livemanage came the same way ([its tools](../../../../livemanage/docs/specs/015-api/mcp.md)).

**The one MCP.** The server runs at `https://mcp.liveworkspace.app/mcp` and is the only MCP any page, help
article or listing names. It is the only MCP Worker: each app's tools are a package the app owns and this Worker
runs, and the apps' old addresses (`mcp.<app>.app`) are routes on it that carry existing connections
([The app MCPs fold in](#the-app-mcps-fold-in)).

## Why

Today an assistant connects to each app separately: five connections, five sign-ins, five tokens against the
account's 20, five tool lists (about 150 tools, 600 KB). Cross-app work ("turn this retro into a plan and write it
up") needs several connections set up in advance. Merging the lists alone would make picking worse: livediagram,
livedocuments and liveknowledge already share names (`create_document`, `find_documents`, `share_document`). So the
server is shaped to pick better than five servers, and the eval says whether it does.

## Three layers

1. **Core verbs, always listed.** Fourteen tools that work on any item:

   | Tool                   | Does                                                                                                                                      |
   | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
   | `find_items`           | Finds items by name across the apps; `kind` narrows to one kind, `where` reads what is shared with the person, archived or the Trash      |
   | `read_item`            | Reads one item (its tabs and their content, as the app's own read tool does)                                                              |
   | `create_item`          | Makes an item of a `kind`: diagram, deck, article, infographic, plan, design, knowledgebase, site, in a folder or space when one is named |
   | `share_item`           | Shares an item by link with a role                                                                                                        |
   | `rename_item`          | Renames an item                                                                                                                           |
   | `list_folders`         | Lists the folders of each space the person is in, with their paths ([below](#folders-and-moving))                                         |
   | `move_item`            | Moves an item to another folder or space ([below](#folders-and-moving))                                                                   |
   | `trash_item`           | Moves an item to the Trash                                                                                                                |
   | `restore_item`         | Restores an item from the Trash                                                                                                           |
   | `style_item`           | Changes an item's theme, font or finish at any time (one tab or every tab); a doc or diagram also takes a whole look                      |
   | `view_image`           | Shows one picture an item holds (or one of the person's own), as image content ([below](#seeing-a-picture))                               |
   | `list_app_tools`       | Lists one kind's editing tools, with their input schemas                                                                                  |
   | `read_with_app_tool`   | Calls one of those tools that only reads (`readOnlyHint`), by name                                                                        |
   | `change_with_app_tool` | Calls one of those tools that changes something, by name                                                                                  |

   `style_item` calls the app's own restyle tool (`style_document`, `style_project`, `style_design`): a theme
   recolours what still wears the old theme's colours and keeps colours set by hand. `tab` narrows it to one tab.
   `style` (a whole look, as `create_item` takes) is a doc's or a diagram's alone, and a knowledgebase has one look, so
   it takes no `tab` or `finish`; each is refused by name rather than ignored. `create_item` refuses the same way
   what its kind cannot take: `style` or `font` for anything but a doc or a diagram, and `theme` for a
   knowledgebase (set after with `style_item`). `read_item` with `tabId` on a knowledgebase is refused, naming
   `read_knowledge_page`, rather than answering the whole page tree.

   **Unknown arguments refused.** A key a verb does not take is never dropped: `style_item` given `tabId` (its field
   is `tab`) once restyled every tab. Every core verb refuses a call with a key outside its input schema, does
   nothing, and names the key, the one it most likely meant (the same word with or without `Id` or a plural `s`, any
   case, or a letter or two off) and every argument it takes (`@liveworkspace/mcp-kit/unknown-keys`). Each app's MCP
   does the same for its own tools (its mcp-server.md §4.17), so an editing tool's `arguments` are held to its
   schema too; those `arguments` sent as JSON text are read as the object, and anything else that is not an object
   is refused rather than run with none.

   An item is named by its **ref**, `<kind>:<id>` (`diagram:Ab3…`), which `find_items` and `create_item` answer.
   The kinds and the app each belongs to: `diagram` (livediagram), `doc` (livedocuments: a deck, an article or an
   infographic; `create_item` takes those three as kinds and answers a `doc:` ref), `plan` (liveplanner), `design`
   (livedesign), `knowledgebase` (liveknowledge), `site` (livesites), `person` (livemanage: `share_item`
   refuses one in words, as only a person shares someone's file).

2. **Editing tools, on demand.** Each app's other tools (diagram elements, board cards, sheet cells, article
   writing, knowledgebase pages) come back from `list_app_tools(kind)`, each marked `readOnly` or not, and run through
   `read_with_app_tool` or `change_with_app_tool`. An assistant normally sees fourteen tools, not about 150.
   So that finding a tool takes one call, not two, `list_app_tools`' description names every kind's tools, reads
   and changes apart (about 1,250 tokens more); a name it gets wrong answers with the names it has. And the item a
   tool works on can be given as a ref, on the verb (`ref`) or in its arguments: it goes in as the app's own id
   argument (`projectId`, `documentId`, `designId`), which is the argument assistants most often got wrong. A client with its own tool search (it defers tool definitions until
   needed) connects to `/mcp?tools=all` instead: that lists the core verbs and every editing tool, each callable
   by name.

3. **Names by what they make, never by app.** Every editing tool is renamed from its app's name:
   - the app's own item word becomes its kind: `update_document` in livediagram is `update_diagram`,
     `create_project` in liveplanner is `create_plan`, `find_documents` in liveknowledge is `find_knowledgebases`;
   - a name with no subject of its own gets its kind after the verb: `add_tab` is `add_diagram_tab`,
     `add_plan_tab`, `add_doc_tab`; `upload_image`, `list_templates`, `change_threads` the same;
   - liveknowledge's page tools say whose pages they are: `create_knowledge_page`, `search_knowledge_pages`;
   - livesites's tools already say `site` and keep their names (`create_site`, `change_site`, `publish_site`), and
     one with no subject of its own gets the word as above (`list_site_threads`). A site is made of pages and
     sections, so it has no tool that draws elements, wireframe pages or components;
   - livemanage's record, reminder and review tools say whose they are: `add_person_record`, `change_person_reminders`;
   - a handful read better by hand: liveplanner's `change_items` and `list_items` are `change_cards` and
     `list_cards`; liveknowledge's `get_context`, `report_gap`, `suggest_edit` and `request_approval` are
     `get_knowledge_context`, `report_knowledge_gap`, `suggest_knowledge_edit`, `request_knowledge_approval`.

   No two tools share a name, and no name says a bare "document". A naming test fails on a clash, on "document", or
   on a name with no subject word (the kinds, and card, sheet, board, form, article, item, app_tool; the core `view_image` alone, whose picture may be any app's). Every
   description opens with the noun people use and the app ("For a diagram (livediagram)."), and every old tool name
   inside a description, the app's instructions, a prompt, a view, a refusal or an answer's own guidance (its `next`
   and `note`) is rewritten to its new name, so an answer's "call read_document next" says `read_diagram`. What a
   person wrote (a page, a card, a comment, a cell) comes back exactly as written, even when it names a tool. The apps' deprecated aliases (livediagram's `*_diagram(s)` names) are not listed.

## Fit for Claude's connector directory

The server is built to be listed in Claude's connector directory, so it meets its review criteria
(claude.com/docs/connectors/building/review-criteria), checked again whenever they change:

- **Every tool has a `title` and the hints that apply**, said in full rather than left to the defaults:
  `readOnlyHint: true` on a tool that only reads, `destructiveHint` true or false on every other. An editing tool
  keeps its app's own annotations, title and all, under its new name. A tool that deletes, trashes, archives,
  overwrites, shares or moves to other people is destructive (`move_item`, and `share_item` and every app's share tool among them: a link opens the item to
  anyone who has it), so a client asks before each call; a tool named for reading (`find_`, `read_`, `list_`,
  `search_`, `get_`) only reads. A test over every listed tool, the core verbs and `?tools=all`, keeps it so.
- **Reading and changing never share a tool.** The directory refuses one tool that does both, so an editing tool
  runs through `read_with_app_tool` (read-only, and it refuses a tool that changes anything) or
  `change_with_app_tool` (marked destructive, and it refuses a read-only tool, naming the other).
- **Input schemas any client can send on**: JSON Schema every draft reads alike, so no tuples (mcp-kit says them
  as plain arrays with an exact length).
- **No instructions out of place**: descriptions say what a tool does and when; they never send the assistant to
  other tools the person didn't ask for, nor to outside instructions. What items hold is data.
- **Sign-in as the directory expects**: OAuth 2.1 with S256 PKCE, dynamic client registration and Client ID
  Metadata Documents, a 401 with `resource_metadata` for a missing or refused token, and
  `https://claude.ai/api/mcp/auth_callback`, loopback and registered app-scheme redirects accepted (mcp-kit's
  authorization server, [Tokens](#tokens) and [Redirect addresses](#redirect-addresses)). Access tokens are this
  server's own, short-lived, with rotating refresh tokens, and never reach an app's api (MCP 2025-11-25
  authorization, "Token Handling", "Access Token Privilege Restriction", "Token Theft"). Every answer that carries a token says
  `Cache-Control: no-store` (RFC 6749 §5.1), and Cancel on the consent page sends the person back to the client
  with `error=access_denied` (RFC 6749 §4.1.2.1), so the AI tool stops waiting rather than hanging on a page that
  says to close it. Once the client and its redirect URI are known good, an authorize request it got wrong (a
  `response_type` other than `code`, no S256 `code_challenge`) goes back to the client the same way, with
  `error=unsupported_response_type` or `invalid_request`, words and its `state`; only an unknown client or redirect
  URI is answered on the page itself.
- **Streamable HTTP, stateless**: every request is answered on its own, with no session id. `POST /mcp` carries
  the JSON-RPC; `GET /mcp` with a token answers `405 Method Not Allowed` (the spec's way to say the server opens no
  stream of its own: it never sends a message nobody asked for), so a client never holds an empty stream open or
  keeps reconnecting one.
- **Readable from a browser**: every answer, the old addresses' and the refused token's 401 included, allows any
  origin and exposes `WWW-Authenticate` and `Mcp-Session-Id`, so a client running in a page (the MCP Inspector, a
  web app) can read the challenge and start signing in. The Bearer token is the authorization, never the origin.

For the connector directory: its docs are the help centre's "Connect an AI Tool (MCP)" article (the listing's
`documentationUrl`), its privacy policy liveworkspace.app/privacy ("Connected AI tools"), its support the help
centre's contact page, and its icon `liveworkspace-icon-512.png`.

The directory also lists a plugin bundle that connects to this same URL and adds skills on using it well
([claude-plugin.md](claude-plugin.md)).

## How it works

A router in front of each app's tools, in one Worker. Each app's MCP is a package in that app's folder
(`<app>/apps/mcp`: its tools, prompts, resources and views, with their tests), and this Worker runs each one in
process, as the person, with the account token the connection holds on the server (an account token works on every
app). The client's own token is never passed on: it is this server's, for this server alone ([Tokens](#tokens)).
An app's tools reach its api over this Worker's service binding to that api. An app's answer comes back as it is,
the old tool names in its guidance and refusals rewritten, never in what a person wrote. A tool call the app's MCP
answers with a JSON-RPC error comes back as a tool error (`isError`) in the app's own words, so the assistant can
correct the call; only a tool name this server doesn't have is a protocol error, and only a failure to reach the app
answers "try again". An app that refuses the token (its 401) ends the connection only when liveworkspace refuses it
too ([One app refusing](#one-app-refusing)).

The core verbs map to each app's existing tools: `find_items` to `find_documents`, `find_projects` or
`find_designs` (with `shared: true` for `where: "shared"`, [below](#items-shared-with-the-person); or `list_trash` with `where: "trash"`, which takes no query: the one MCP keeps the items whose name
holds every word of `query`, case aside, at most `limit` of them), across every allowed app at once, six at most,
each app's matches marked with their refs; `read_item` to the app's read tool (`list_pages` for a knowledgebase); `create_item`
to its create tool, a deck, article or infographic starting from livedocuments' blank slide deck, blank article or
blank infographic template, and a doc's or a diagram's `style` (a recipe from livedocuments' style guide, or a look
by diagram kind from livediagram's, or `auto`) and `font` passed on as its look (a diagram left without one is dressed
by livediagram's picker, from its name; any other kind given either, or a knowledgebase given a theme, is refused
before the app is called); the rest to the matching share, rename, delete and restore tools. An app that fails
during `find_items` is named in the answer with its error; the others still answer.

Each app's tool list is read from its package once per isolate and kept 10 minutes.

### Items shared with the person

An assistant finds and reads what other people shared with the person, as the Explorer's Shared With Me page does.

- **What counts as shared with me** is exactly that page: an item in someone else's space that the person opened
  through a share link, while the link is live and the item is not in the Trash. Nothing the person owns or reaches through a
  space is there, nor an item dismissed from the page. A link someone was sent and never opened isn't found by name; its
  address can be read (below). It is the same read of the index, asked through each app's api as the person.
- **Finding.** `find_items` with `where: "shared"` lists them in every app the connection may reach, or in one `kind`,
  each word of `query` in the name, the last opened first. Each match carries `shared: true`, `role` (`view`,
  `participate` or `edit`, what the person's link lets them do) and `owner`, the owner's name, where the page shows one:
  an item in someone's team has none, and a name that can't be read is left out. `library` is `"shared"`.
- **A list cut short says so.** An app answers at most `limit` matches (20 by default, 50 at most). When it holds more,
  the answer carries `more`: which kinds were cut, and that a higher `limit` (up to 50) or a `query` finds the rest; at
  50, that a `query` does. It is said for the library, shared items and archived items alike, and for the Trash, which
  is listed whole unless a `limit` is given. Each app is asked for one match more than is shown, so it costs no call, and `count` counts what is shown.
- **Nothing in the library.** A search of the library with a `query` that finds nothing answers a `note`: shared items are
  found with `where: "shared"`. It never searches them by itself, so one call never costs two lists in every app.
- **Its place stays private.** No answer names the folder or the space a shared item is in.
- **Reading one found this way** is reading any item: its ref goes to `read_item` and to every tool that takes the
  item's id. Each call is checked as the editor's is, when it is made: the link the person opened must still be live, at
  its level and on its tab. Once the link is removed, lapses or changes, the next call hears so.
- **A share link's address** (`https://www.liveplanner.app/project/shared?s=<code>`) is taken wherever a tool takes the
  item's ref or id, as is the item's own address (`/project/<id>`). It is opened through the app's own share door, the
  one the editor opens it with, so it is read at the link's level and listed in Shared With Me afterwards, as
  opening it in the browser lists it. An address on another site, or one that names no item, is refused in words.
- **What a link refuses, in words**: one behind a share password (the person opens it in the
  app; an assistant never asks for a password and no tool takes one), one for signed-in people at named email domains and
  one that no longer works. None of these signs the connection out.
- **A link to one tab** opens that tab through every tool the editor allows on it, by ref and by address: its
  elements, sheets, cards, forms and threads are read, and changed as the link's role allows. The tool finds the tab
  itself and names it to the api, so the assistant needn't know about it. Another tab of the item reads as one that
  doesn't exist: no answer lists it, and naming it, or a sheet, card, form or thread on it, is refused in the
  words an unknown one is. What the editor keeps from a one-tab link (the item's name, its tabs, its card types, its
  automations) stays refused. Somebody with the whole item is asked for nothing more.
- **Changes follow the role.** An Editor's assistant changes the item; a Participant's takes part as they do in the
  editor (comments, a sheet's cells); a Viewer's reads. The
  item's owner and their space alone share, move, archive or delete it. A connection that only reads, or reaches only some
  apps, keeps that limit here.

### Comments that ask for a response

Every app's comment tools (`change_threads` in livediagram, livedocuments, livedesign and liveknowledge,
`change_plan_threads` in liveplanner) take `needsResponse` on a `start` or a `reply`: `true` when the person must
answer or act, the only way an agent's comment reaches anyone's Inbox ([Inbox reading "AI
comments"](../004-index/inbox-reading.md#ai-comments)). Left out, the comment is written and shown as Generated by AI
with the assistant's name, and makes no Inbox entry, so a run of an agent's comments never fills the Inbox. The
tools' descriptions say so, and so does this server's own guidance on comments, which every host reads.

### Threads on words

A thread can sit on some words of an article's writing rather than on a canvas element (a margin note: livedocuments'
and liveknowledge's). The comment listing every app's `list_threads` reads (`@liveworkspace/api-schema`
`DocumentCommentThread`) then carries `anchor`: `{ text }`, the words the thread is on (at most 280 characters, from
the saved writing, never a draft), or `{ detached: true }` when those words were deleted and the thread kept. An app
that has no such threads never sends it. `change_threads` works such a thread by its ref like any other.

### Seeing a picture

Every app's read tools name pictures by id or link only: a card's Image fields, Designs and attachments
(`list_cards`), an image element's `imageId` on a diagram, doc or design, a knowledgebase page's `![alt](<id>)`, a
gallery's `list_images`. `view_image` shows one of them to the model as MCP image content, so an agent reading a bug
report sees its screenshot.

- **Input.** `picture`: the id, or the link a read tool lists (`https://www.liveplanner.app/api/images/<id>?p=<plan>`,
  the path alone too). `ref`: the item that holds it (`plan:<id>`). A link that names its item and its app's host
  needs no `ref`; a `ref` and a link naming another item are refused, naming both. `kind` alone (no item) reads one of
  the person's own gallery pictures, as `list_images` lists them. `original: true` asks for the file as stored.
  Unknown keys are refused as every core verb refuses them.
- **Access is the app's.** The picture is read through the app's own picture route, as the person, with the account
  token the connection holds ([Media](../006-media/media.md#what-lives-where): `GET /api/images/<id>?d=|p=`), so the
  share check is the one the editor's reads pass: the picture's owner, a member of its team gallery, or anyone who
  may read the item (owner, team, every share role, a tab scope's own tab) when the item places it. Anything else is
  the route's 404, refused as "no picture `<id>` this connection can read in `<ref>`", which says nothing of whether
  it exists. An app the connection may not reach is refused before any read, as every core verb refuses it.
- **Sized for a model.** By default the long edge is at most 1600 px (Claude scales anything larger down to about
  that before reading it, so more pixels only cost bytes): a larger PNG, JPEG or GIF is drawn down to a PNG at 1600
  px, then 1200, then 800 until it is under the 3.5 MB an answer's picture may carry (Claude's API takes 5 MB a
  picture as base64, a third larger). A picture already within both is sent as stored. A WebP, or a picture past 8
  million pixels or 8 MB (more than a Worker's memory holds to decode), is sent as stored when it is under 3.5 MB,
  with a note that it was not resized; otherwise refused, naming its size and the CLI's `image get`, which saves any
  picture to a file. `original: true` sends the stored file whenever it is under 3.5 MB, and refuses it otherwise.
- **The answer.** A text block first (`ref`, `picture`, its type, stored size and pixels, the size sent, and
  `resized` or a `note`), then the image. A PDF an email brought (liveplanner attachments) is not a picture: refused,
  naming `image get`.
- **Read-only**, `readOnlyHint: true`, one app call: the route's read.

Every read tool that lists pictures says in its description how to see them, naming `view_image`: liveplanner's
`list_items` (here `list_cards`), and each app's `list_images`.

### Contact sheets

`list_images` with `image: true` attaches one PNG of the first 12 pictures it lists, so an assistant can tell which is
which. Every app that has the tool (livediagram, livedocuments, livedesign, liveknowledge and livesites; liveplanner has no
gallery tool) answers with the same sheet, drawn by the one shared package (`@liveworkspace/agent-pictures`).

- **Every picture is on it, whole.** Each sits in a cell of its own, fitted and centred on a grey plate, so a see-through
  logo shows whether it is dark or white, above its place in the list and its name. The sheet is an SVG of its own, as
  large as its cells: never a tab, since an app that draws a tab as pages draws only what falls on one. A few pictures
  take fewer columns, so no row is mostly empty.
- **A large picture is shrunk, never replaced by a box.** Pictures are read and shrunk one after another, so at most one is
  held at a time, and none whole but a WebP: a PNG and a GIF are read a row at a time, a JPEG by the lowest frequencies of
  its blocks, which is all a small copy needs. Each small copy is between one and two times its cell.
- **PNG, JPEG, WebP and GIF are all drawn**, turned by their Orientation as a browser turns them, a moving one as its
  first frame. WebP is decoded by libwebp (`@jsquash/webp`), in a memory of its own that goes with the picture.
- **What is not drawn is said.** A picture whose file is gone or damaged keeps its cell and its caption, with "could not
  be drawn", and a line before the sheet names its place and why. Limits, each far past a camera's: 100 million pixels a
  picture and 250 million a sheet (time), and 12.6 million for a WebP (memory: libwebp holds it whole).

### An SVG logo

Most logos are kept as SVG, and the gallery never stores one: it is a document, which can carry a script or call an
outside address ([Media](../006-media/media.md#uploads)). So `upload_image`, in every app, takes an SVG by address or as
data (base64, a `data:` URL, or its own text) and stores the PNG it draws, see-through where the drawing is. A picture a
page's Markdown names by address is taken the same way. People's own uploads, the CLIs' and a `putUrl`'s are as they
were.

- **Its size.** 1024 pixels on the longest side, or `size`, 16 to 2048. Its shape is its own `width` and `height`, else its
  `viewBox`, else what it draws. One too complex to draw at 1024 is drawn at the largest of 768, 512, 384 and 256 it can
  be, saying so; at a size that was asked for it is refused, saying to ask for less.
- **What is drawn is what is on a list.** The file is read by a tokenizer into elements, and a new drawing is made of only
  the shapes, text, paints, clips, masks, markers, filters, attributes and style properties the list names, each value
  checked; the file itself never reaches the renderer. A link goes only to an id in the file. An embedded picture is a
  PNG, JPEG or GIF by its own bytes. So a script, an event attribute, a `foreignObject`, an outside picture, style sheet or
  font, a `javascript:` address and an animation are not in the drawing.
- **Refused unread:** a DOCTYPE with rules of its own (entities), text that is not UTF-8 or not well formed, and a
  compressed file (`.svgz`).
- **Limits, checked before anything is drawn**, since the renderer can't be stopped once it has begun: 2 MB, 10,000 elements
  64 deep, 5,000 letters, 20,000 shapes once every copy, pattern, mask and marker is followed, 4 megapixels of embedded
  pictures, no number past a million, and an estimate of the CPU time and memory the drawing takes at its size.
- **What the person hears.** `note` says the size it was drawn at, names a font that was swapped (text is set in the app's
  own fonts where it has them, else Inter) and what was left out. An SVG that can't be drawn, or draws nothing, is
  refused with the reason and what to do.
- **By address,** it is fetched as any picture is: https, public addresses alone, each redirect checked, 10 seconds.

### Whose gallery a picture is in

A picture an assistant adds goes where the editor would put it, and an assistant can use a space's own pictures (Work
Tracker 2141). The rules are the apps' ([media.md](../006-media/media.md#team-galleries)); these tools only name the
file or the space. "The file" is each app's own item (`documentId`, `designId`, `siteId`).

- **`upload_image`** takes the file the picture is for and files it in that file's space, under the space's Image
  Storage. A file in a space made for somebody else files it there. With no file, or one the person can't add to, it goes to
  their own space. The answer says where it went: `gallery`, the space's name ([their own by its name](#a-persons-own-space-by-its-name) too), with `teamId` for any space but their own. Images
  a page's Markdown names by URL are filed for that page's file the same way.
- **`list_images`** takes the file, and lists its space's pictures with the person's own, or `teamId` for one space's
  alone. Each picture says its `gallery`.
- **Placing.** A tool that writes elements to a file accepts a picture of the person's own or of that file's space. One of
  another space is refused by name, as before.
- **`delete_image`** takes the file or `teamId` to remove a space's pictures, for the space's admins alone: anyone else is
  told so and nothing is deleted. Without either it removes the person's own.
- **Someone outside the space** gets nothing: the api answers a space they are not in as missing, the file's space is
  only read for a member, and an upload for such a file stays in their own gallery.
- **The CLIs** follow the same rules: `image ls` and `image add` take `--for <file>`, `image ls` and `image rm` take
  `--space <id>`, and each prints the gallery.
- **liveplanner is different on purpose.** Its `upload_image` always takes the plan, which keeps the grant that lets
  everyone on it see the picture, and the picture stays in the uploader's gallery, as its editor does. It has no list or
  delete.

### A person's own space, by its name

An assistant and a CLI are told the name a person's own space has, such as "Ada’s Space"
([own-space.md](../003-accounts/own-space.md#its-name)), wherever they are told where something is or went: a new file at its top, a picture's `gallery`, an
unarchived file, a saved Page Design's `whose`, and the folder a repository's `INDEX.md` gives.

- **"My Work"** is said for a guest, for an account not converted yet, by an api from before the name was answered, and
  when the name can't be read. A name that can't be read never fails what was asked.
- **`library`** still answers `personal` for a file of theirs, as scripts and older clients read it.
- **As input**, `personal`, no space at all, "My Work", the space's name (case ignored, `'` or `’` alike) and its id all
  mean it. A name another space they are in has too is refused as ambiguous, listing both ids. A space really called
  "Personal" or "My Work" is reached by its id.
- **Somebody else's own space** is a space like any other: its own name, for someone in it. Its id is never answered as
  the caller's, and is refused for anyone outside it.

### Folders and moving

An assistant puts a thing where the person says, in their words ("in the Finance folder of my work"), and files it
elsewhere later (Work Tracker 2142).

- **`list_folders`** lists the folders of every space the person is in, their own first, each with its path
  (`Clients/Acme`) and id; `space` narrows it to one, `query` to paths holding each word.
- **`create_item`**, and every app's own create tool, takes an optional `folder` and `space`. A `space` alone is its top.
  With neither, the item goes where it always did: the default folder for its kind, else the top of their own space.
- **`move_item`** moves an item of any kind to a `folder`, a `space` (its top), or both. An archived item, or one in the
  Trash, is refused, saying how to bring it back first.
- **A folder in words.** It is named by its id (or the start of it), its name in any case, its path, or the end of its path,
  and `space` by its name or id, as [a person's own space](#a-persons-own-space-by-its-name) is. Only the spaces the person is
  in are looked through. Several folders of one name are refused with each listed, its path, space and id, for the person to
  choose; a folder that is in another space than the one named is said to be there, never used; an unknown one names the nearest.
- **Where it is now.** Every answer says: `folder` on a create (`Clients/Acme in Ada’s Space`), `where`, `space` and `folder`
  on a move. Should the folder leave its space in the same moment, the item is at the top, and that is what is said.
- **To another space, the person agrees first.** Who can open the item changes, so the first `move_item` moves nothing and
  answers what the Explorer's Move Folder step says ([one-explorer.md](../004-index/one-explorer.md)): how many people **gain**
  and **lose access** (never who: an API token isn't told a space's members), that its share link keeps working, and that a Community post stops
  showing where the organisation has publishing off. It carries a `confirm` value, and only that value, sent back, moves it.
  If any of it has changed by then, nothing moves and the new facts come with a new `confirm`. While accounts can't say who is
  in a space, that is said, and the move is still offered. Within a space there is nothing to agree to: it just moves.
- **The index decides who may** ([one-explorer-contracts.md](../004-index/one-explorer-contracts.md#moving-a-folder-to-another-space)):
  someone joined in both spaces, never a link's visitor. A folder the person can't add to is refused by name, and a read-only
  connection is told it is one. A move inside a space names no space to the index, so it can't become a move to another.

### Nothing an app's MCP offers is lost

Everything each app's own MCP serves reaches the person through the one MCP, for the apps they allowed:

- **Every tool.** Each app tool runs through `read_with_app_tool` or `change_with_app_tool`, or by its own name (all
  of them are listed with `?tools=all`), the views' own `view_*` tools too, as each app's MCP lists them: a host
  without MCP Apps lets the model call them for a picture, and with `?tools=all` each keeps its `_meta`, so a host
  with MCP Apps keeps the ones marked for the view alone from the model.
- **Each app's guidance.** The server instructions each app's MCP gives (liveknowledge's trust and health rules,
  livedocuments' pictures, archived items, and so on) come back from `list_app_tools(kind)` as `guide`, old tool
  names rewritten, read once per isolate and kept 10 minutes.
- **Prompts.** Every allowed app's prompts are listed (`prompts/list`) and run (`prompts/get`) through the app, the
  app's item word in a name made its noun (`show_my_document` is `show_my_diagram`, `show_my_doc` and
  `show_my_knowledgebase`; `show_my_project` is `show_my_plan`; livesites's `show_my_design` is `show_my_site`), and old tool names in their texts rewritten.
- **Resources.** Every allowed app's resources (the element schemas, the views' `ui://` pages) are listed and read
  through the app that owns the URI (`<app>://…` or `ui://<app>/…`), old tool names in their texts rewritten, so a
  view calls its tools by their names here.
- **Interactive views.** A tool that links an app's view keeps its `_meta`, so with `?tools=all` a host with MCP
  Apps shows the view beside the result. Through the core verbs, which serve every app, the result's picture shows
  instead, as in a host without MCP Apps.
- **A tool an app retired is refused in the app's words.** When an app removes a tool (livesites's tab tools, since a
  site is one tab, and the tools that drew elements, pages and components on it), a call to it, by its own name or through the core verbs, gets an error result with the app's own
  refusal, old tool names rewritten (`liveworkspace/apps/mcp/src/retired-tools.ts`), before the app is reached. A name
  no app ever had still gets "No tool named".

## Sign-in and per-app consent

OAuth 2.1 with PKCE, dynamic registration and Client ID Metadata Documents (`@liveworkspace/mcp-kit`). The consent
page is liveworkspace.app's `/oauth/consent` (signed in, never indexed, linked from nowhere). It lists every
app this server serves, each ticked; clearing one keeps that app's tools away from this connection. The page and the server read
one list (`MCP_APPS`, `@liveworkspace/api-kit/mcp-apps`), so an app held out of the headers, app switchers and footers until its
launch is offered here all the same: left off, it would be refused to every connection with no way to allow it. Approving makes an ordinary account
token named after the client (the Settings panel's API Tokens list it, and revoke it), hands it to the server, which
keeps it and hands the client tokens of its own ([Tokens](#tokens)), and the server keeps which apps it may reach, by
the account token's hash, as long as the client's registration. A token with no such record (one pasted from Settings,
during the [move-over window](#existing-connections)) reaches every app; when the record can't be read (the store fails), the request
answers 503, try again, rather than guessing, so a failure never widens a connection to every app. A record is never widened either: an app it does not name stays out of
reach until the person approves the connection again, which is all it takes. The page sends the apps it offered with the ones
ticked, so a refusal says which it was: the app **was left unticked**, or the connection **was approved before the app was
offered**, each with what to do (connect again). A kind this server does not serve is refused as no kind of its own, never as
unticked, and a call to a tool no allowed app has names the kinds out of reach, since the tool may be one of theirs. A reconnect replaces the client's earlier token, as each
app's MCP does: the server keeps the ids it handed each client per account (the account the minted token belongs to, asked of liveworkspace as a request's token is), the last five, and answers the consent page only that account's. A client whose id many people share (a Client ID Metadata Document's URL, such as
Claude's) so never hands one person's earlier token ids to another, nor loses a person's own among everyone else's; when the
account can't be learnt, nothing is kept and nothing replaced. Cancel mints nothing: the server forgets the request and the browser goes back to the client's
redirect address with `error=access_denied` (and its `state`), so the AI tool says the connection was declined; when
the request has already expired, the page says the connection was cancelled.

## The app MCPs fold in

Each app keeps its MCP's code, in its own folder, and owns its tools; what goes is the app's MCP Worker. This
Worker runs every app's MCP, so there is one deploy, one KV namespace and one place to test the whole connection.

- **What each app's package is handed.** Its api (`LIVEDIAGRAM_API`, `LIVEDOCUMENTS_API`, ... service bindings on
  this Worker), its editor's origin for links (`<APP>_BASE_URL`), the short-lived scratch KV (this Worker's
  `OAUTH_KV`, which keeps a token's client name by the token's hash, the same for every app) and its telemetry key
  (`<APP>_TELEMETRY_KEY`, the same secret as that app's api `TELEMETRY_KEY`), so `Mcp·Used` stays counted per app.
  A deployment that sets no telemetry key sends no MCP telemetry for that app. It is also handed this Worker's
  `TELEMETRY` binding to `liveworkspace-telemetry` (`-staging`), which its posts take first (`sendTelemetryBatch`,
  `@liveworkspace/telemetry`), `TELEMETRY_URL` the fallback: this Worker is on liveworkspace.app's zone, where a
  fetch to the public telemetry route is never routed to the telemetry Worker (liveplanner Work Tracker 1718). It
  fetches nothing else on liveworkspace.app by URL: the apps over their bindings, and only Google Fonts and the
  emoji CDN for previews.
- **Its old address.** `mcp.<app>.app` is a custom domain on this Worker. A request to `/mcp` there with a token is
  passed through to that app's own MCP package as it is, so a connection made before the fold keeps the tool names,
  descriptions, instructions, prompts and resources it was given, until its token ends or the
  [move-over window](#existing-connections) closes, whichever is first (a client holds the tool list it read and
  calls those names). A token this server issued is for `mcp.liveworkspace.app` alone, so an old address refuses it
  with the pointer. A token whose per-app consent leaves that app out gets the pointer at
  `https://mcp.liveworkspace.app/mcp` instead. Its sign-in endpoints refuse in words that point there: registration,
  authorize and the token exchange; its discovery metadata says the same. A token that ended answers 401 with that
  pointer. `/health` answers there, for the status page.
- **The apps' own consent and device pages are removed.** Their CLIs sign in here (below).
- **Its tests stay with it.** Each app's MCP package keeps its unit tests and eval; this Worker's tests cover the
  routing, the old addresses and the wiring of each package.

**The CLIs sign in here.** Each app's API reports this server as its `oauthIssuer`, so every CLI version signs in
through it with no new release: its built-in clients are the one CLI and each app's own (`<app>-cli`), each verified. Browser
sign-in uses the same consent page without the app list (a CLI calls the app's API, not this server); device
sign-in uses liveworkspace.app's `/oauth/device`.

**Moving the old addresses.** A custom domain belongs to one Worker, so each app's MCP Worker is deleted before this
Worker's deploy claims its address (docs/ci.md "Deploys"); between the two, the old address does not answer.

## Tokens

The client never holds a credential an app's api accepts (Work Tracker 1447, 1448). What the token exchange hands an
AI tool:

| Token         | Shape           | Lives                                                                                     |
| ------------- | --------------- | ----------------------------------------------------------------------------------------- |
| Access token  | `lwm_…`, opaque | 1 hour (never past the account token behind it)                                           |
| Refresh token | `lwr_…`, opaque | 90 days from its own issue, rotated on every use (never past the account token behind it) |

- **Audience.** Each access token is issued for this server's resource, `<origin>/mcp` (RFC 8707: a `resource`
  the client names at authorize or token must be that, or the request is refused `invalid_target`). `/mcp` accepts
  only an access token issued for its own origin; any other (another server's, an old address's, an expired or
  revoked one, a made-up one) answers `401 invalid_token` with the `WWW-Authenticate` challenge, before
  `initialize` or `tools/list` run.
- **No passthrough.** The account token the consent page minted stays on the server, sealed in `OAUTH_KV` under a
  key only the client's own tokens derive, so the store alone opens nothing. Each request opens it with the access
  token and calls the apps with it; the client's `lwm_` token goes nowhere past this Worker, and an app's api would
  refuse it.
- **Still live.** Before a request runs, the account token behind it is checked with liveworkspace (an app api's
  `GET /api/tokens/current`, kept a minute per isolate), so a token revoked in Settings stops `initialize` and
  `tools/list` within a minute, not just tool calls. liveworkspace out of reach lets the request on; the app call
  then judges.
- **An app's 401** is checked with liveworkspace before it ends anything ([One app refusing](#one-app-refusing)).
- **Refresh.** `grant_type=refresh_token` with the client's `client_id` answers a new access token and a new
  refresh token; the old refresh token is spent. Presenting a spent refresh token ends the whole sign-in: the
  refresh chain and every access token from it stop (they are checked against the chain's record on every request),
  and the client signs in again. The one just spent, presented again within 30 seconds, is a client's own two
  calls at once: refused, nothing ended. A refused account token (revoked in Settings, or ended) ends the chain the same way,
  so a client never loops refreshing a dead sign-in. Discovery advertises `refresh_token` among the grants.
- **Storage.** One record per sign-in (`mcp-fam:<id>`, as long as its refresh token) and one per live access token
  (`mcp-at:<hash>`, an hour), both with KV expirations, so nothing outlives its token. Refresh tokens carry their
  sign-in's id, so a spent one needs no record of its own to be caught.
- **The CLIs are unchanged.** A built-in client (`<app>-cli`) calls its app's api, not this server, so it still gets
  the account token itself, as every CLI version expects.

### One app refusing

An app answers 401 to a good token when the fault is its own, such as an api with no accounts client set. One app's
fault never signs the person out of the others, and a dead token is never kept alive:

- **The recheck.** On an app's 401 the server asks liveworkspace again whether the token is live, afresh: not from the
  answer it kept for a minute, nor from the one the api it asks kept, since either may be from before a revoke. One
  recheck a request at most, however many apps refuse, and its answer replaces the kept one.
- **Live: that app's own failure.** Only a clear yes counts. The request goes on and the sign-in stays. A tool call for
  that app is a tool error in words: which app couldn't be reached, that the others still work, and that signing in
  again won't help. `find_items` across the apps names it in `failed` beside the others' items; the lists of tools,
  prompts and resources leave it out; a prompt or tool that isn't found while an app is left out says which app that
  was; a prompt or resource read of its own is a protocol error in the same words. A warning in the log names the app,
  never the token.
- **Anything else: the token is refused.** liveworkspace's own 401, an error, no answer in 5 seconds, or no way to ask
  it: the whole request answers 401 with the sign-in challenge, and the connection's sign-in ends, so its refresh token
  stops too.
- **When the app is livediagram.** The recheck asks livediagram's api, so its answer is judged like any other: a 401
  there is a refused token, for livediagram's own calls and for every app's. An api with no accounts client answers 503,
  not 401 ([below](#an-app-that-cant-check-tokens)), so a livediagram set up wrongly takes only itself down: the check
  before a request lets it on, livediagram's calls fail by name and the other apps answer. While it lasts, a 401 from
  another app can't be shown to be that app's fault, so it ends the sign-in.

#### An app that can't check tokens

An app api with `ACCOUNTS_URL`, `ACCOUNTS_CLIENT_ID` or `ACCOUNTS_CLIENT_SECRET` unset can say nothing about a token, so
it answers `503 sign_in_not_configured`, not 401. The call is that app's failure in the words above, with no recheck.

### Existing connections

Tokens handed out before this change are account tokens (`lwt_…`, or `lvd_…` carried over from the old
livediagram.app, docs/migration.md), and the clients holding them keep them (owner,
2026-11-25: accept them for 30 days, then refuse). `/mcp`, and the old addresses, accept an account token until
**2026-12-27** (00:00 UTC), checked with liveworkspace first, so a revoked or made-up one is refused; each use logs
`[mcp] legacy token` (once per token per isolate every ten minutes). From that date an account token answers `401
invalid_token` with "sign in again", and the client's sign-in gives it the new tokens. A Settings API token in a
client's `Authorization` header is an account token too, so it follows the same window; afterwards a tool connects
by signing in. Its dynamic registration (`client_id`) keeps working, as before.

## Client ID Metadata Documents

Besides dynamic registration, a client may use an `https` URL as its `client_id`, pointing at a JSON document that
describes it (draft-ietf-oauth-client-id-metadata-document; Work Tracker 1449), so Claude needs no registration per
connection. Discovery says `client_id_metadata_document_supported: true`.

- **Which URLs.** `https` only, at most 255 characters, a path other than `/`, no user, password, fragment, dot
  segments or port other than 443, and a host name, never an IP address or an internal name, that resolves only to
  public addresses: the platform's one rule
  ([architecture.md](../002-architecture/architecture.md#fetching-a-url-someone-gave)).
- **The fetch.** The name is resolved right before it, inside its 3 seconds. No redirects followed (a 3xx is refused), at most 5 KB (a larger `Content-Length` is refused
  before reading, and reading stops at 5 KB), 3 seconds for the whole fetch, at most 30 uncached fetches an hour
  per address (2,000 from Anthropic's range).
- **The document.** JSON whose `client_id` is exactly the URL, with `redirect_uris` every one of which this server
  accepts ([Redirect addresses](#redirect-addresses)), `token_endpoint_auth_method` absent or `none`, and a
  `client_name` that is not reserved. Its `redirect_uris` are enforced exactly as a registered client's.
- **The cache.** A good document is kept 24 hours; a refused one 5 minutes. A `redirect_uri` the kept copy doesn't
  list fetches the document again once, if the copy is over 5 minutes old, so a client that changed its document
  isn't locked out for a day.
- **On the consent page** such a client is unverified, as a registered one.

## Redirect addresses

Work Tracker 1450, decided by the owner (2026-11-25): app schemes are allowed. A client may register, or list in its
metadata document:

- `https` addresses, matched exactly;
- `http` on a loopback host (`localhost`, `127.0.0.1`, `[::1]`), the port free (RFC 8252 §7.3);
- an app's own scheme (`cursor://…`, `com.example.app:/cb`), matched **exactly** as registered. Web and system
  schemes are refused: `javascript`, `data`, `file`, `vbscript`, `about`, `blob`, `filesystem`, `ftp`, `ws`, `wss`,
  `mailto`, `tel`, `sms`, `intent`, `content`, `jar`, `view-source` and browser-internal ones, plain `http` off
  loopback, a one-letter scheme (a drive letter), a fragment, white space or control characters.

Any app on a computer can claim a scheme, so only PKCE keeps a code it intercepts useless. The consent page names
the client and warns: the sign-in goes to an app on this computer that opens `<scheme>://` links, so continue only
if you just started it there. A name that reads as one of our apps is refused with an app scheme, and a well-known
tool's name passes only with its own scheme (`Cursor` with `cursor://`).

## What people are told

One address, in every place a person could copy one (Work Tracker 1423):

- **Every Build with AI page and help article** names `https://mcp.liveworkspace.app/mcp` and nothing else. The
  client steps are written once, in `@liveworkspace/marketing-site`'s `aiClients`, and every product's page and
  liveknowledge's Connect view render them: the connection is named `liveworkspace` in every client, and the
  product's name appears only where it says which app to keep ticked on the approval page.
- **Prompts name their app or what they make** ("In liveplanner, make a kanban board for ..."), because one
  connection holds every app's tools and a vague request could land in the wrong one. The help article "Connecting AI
  Tools" has a few that cross apps (a plan's status as a livedocuments article, a retro board as a livediagram mind
  map), which is what one connection is for.
- **Tool names in copy are this server's** (`create_item`, `change_cards`, `get_knowledge_context`), never an app's
  own name for the tool. That holds in what the apps answer too: a resource's description, a text view's last line
  (its "left out: read with a bigger budget" footer; the lines above it are the item's own words and stay), and a core
  verb's refusal, where the app's tool for what a core verb does is named as that verb (`restore it with
restore_item`, `find_items lists them`).
- **Someone still on an app's old address** is told it takes no new connections, that a connection made before
  keeps working until its token ends, and that some old hosts no longer resolve; they remove the server and add the
  one address once, ticking every app they use. The note lives in the shared troubleshooting list and the help
  article "Connecting AI Tools", and nowhere else.
- **A guard keeps it so**: `.github/scripts/old-mcp-host-guard.mjs` (the Checks job's **One MCP address** step, so every change runs it) fails when a tracked text file names
  `mcp.<app>.app` (or its staging host) outside this Worker, tests, the migration note, specs and the developer docs.

## The tool-pick eval

Before the server is listed anywhere, an eval measures whether it picks better than the five servers:

- about 60 realistic requests, each with the tool it should lead to and the key arguments;
- run against (a) the five app servers' tool lists together and (b) this server, both its default fourteen and
  `?tools=all`, with a current Claude model and a smaller one;
- reports the right-tool rate, the right-arguments rate, calls per task and the tool-list tokens.

In (b), `list_app_tools` is answered as the server would and the model goes on, up to four steps; a request counts
as picked by its first call that is not discovery. Nothing runs: the eval reads which tool the model calls, never
calls it. The server is listed only when (b) matches or beats (a) on both rates with fewer tool-list tokens.

The eval runs by hand with an Anthropic key in the environment (never in the repo); its last result is recorded in
the repo. CI runs the part that needs no model on every change to a tool (the naming rules, the catalogue built from
the recorded tool lists, every request's expected tool still existing), so a renamed or new tool can't quietly break
picking.

## Limits

- Requests are as each app's MCP allows: the router adds no limit of its own beyond mcp-kit's registration limits.
- `view_image` reads at most 25 MB (the largest picture any tier uploads) and sends at most 3.5 MB.
- A contact sheet draws at most 12 pictures, 100 million pixels each (a WebP 12.6 million) and 250 million together.
- An SVG is at most 2 MB and drawn at most 2048 pixels on its longest side.
- `list_folders` answers at most 300 folders, saying to narrow it past that, and reads at most 4,000.
- One `find_items` call is at most six app calls, whatever `where` is; a share link's address adds one api call to open it; `list_folders` is two reads of one app's api, and `move_item` up to four
  of its item's (the spaces, the folders, what the move would do, the move); any other call is one app call (two for the first call in an
  isolate, which also reads that app's tool list).
