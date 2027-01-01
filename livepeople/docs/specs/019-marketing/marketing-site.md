# Marketing site

`apps/marketing`, a static export at livepeople.app. A thin app: the pages, bands and guards are
[`@liveworkspace/marketing-site`](../../../../packages/marketing-site/README.md)'s, and this folder keeps livepeople's words,
its art and its few bindings.

**The golden rule:** a page claims only what a spec here says livepeople does.

## Pages

| Page                    | For                                                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `/`                     | What it is, then one beat per main feature, the rest as tiles, files from other apps, privacy                          |
| `/features`             | Every feature category, with a way into each                                                                           |
| `/features/<id>`        | Timeline, Catchups, Performance, Reviews, Year, Journeys, Actions, Files, Sharing, Automations, AI Help, AI Assistants |
| `/alternatives`         | The comparisons, and `/alternatives/<tool>` for each                                                                   |
| `/ai`                   | [Build with AI](build-with-ai.md)                                                                                      |
| `/faq`                  | Questions, answered, with FAQPage data built from the same list                                                        |
| `/privacy` and `/terms` | What keeping a private record about someone means, beside liveworkspace's own policies                                 |
| `/security`             | A way to the disclosure policy in the help centre                                                                      |
| `/licences`             | Open-source licences, generated on every build                                                                         |

`/templates` goes to `/community`, the one place livepeople's blank templates are listed.

The sitemap lists every page but `/security`. Each page has its own title and a description of 50 to 160 characters, and each
feature and comparison its own social card.

## Never claimed

- That a person can be embedded, published, or opened by a link without signing in.
- That a person is ever a Community post. The Community holds only our own blank templates.
- That AI reads the files connected to a person, or that Ask answers from a person's file.
- Shared meetings, or anything the person the file is about can see, answer or be told by livepeople.
- "No sign-up": the ways in say an account is free and is what keeps, shares and reminds. Someone kept only in the browser needs none, and the pages say so with its limits (no backup, no sharing).
- Reading or importing from another tool.

Free and Pro are described only as [limits.md](../013-workspace/limits.md) does. While Pro is off, the pages name no plan.

## Privacy and terms

Both are pages of their own, because a file about someone else needs saying plainly. They cover: the writer is responsible for
what they record and for the law and rules where they work; livepeople doesn't tell the person; who can see a record, in
your own space and in a team's; exporting and deleting; and what the summary email holds. liveworkspace.app's
privacy policy and terms still apply, and both pages link to them.

## Look

- **Gold.** The hero is `#f5c518` with `#2a1f00` on it, and so is every primary button, in light and in dark. White is never set
  on gold. Gold text on white is `#7d5a00` ([colour.md](../004-interface-design/colour.md)).
- **The mood line** runs across the hero, as it does across a person's banner, with the app's own five faces.
- **Art is drawn in code**, showing the real screens with invented people only. Performance is blue in all of it.
- Below `lg` a beat is its words alone: the scene beside it would only repeat them. The hero shows a phone's Timeline there.
- Motion is one entrance. With reduced motion everything is in place from the start.
- Art and copy hold a width of 80rem, so a very wide screen gets margins, never stretched pictures. Only the mood line runs
  edge to edge.

## Measured

Page views, Web Vitals and nothing else. Every link into the editor carries its closed `via=<Surface>.<Slot>` source from
`@livepeople/api-schema`.
