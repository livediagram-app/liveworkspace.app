# Site sources

A livesites site shows other apps' items: an article, a knowledgebase, a form, a design, a plan's cards. When one of
its rules must act with nobody signed in ([livesites' automations](../../../../livesites/docs/specs/013-workspace/automations.md)),
the platform gives it two things and nothing more: word that something it shows changed, and a read of exactly those
items as the rule's author. This spec is the index's part of both.

## Names

- A **source** is an item, or a folder of articles, a site shows. The **author** is the person who last saved the rule.
- A **connector** is the person who put a source on the site, as the site recorded it.
- A **watch** is the index's note that a site wants word of a source for a rule of one author.
- An **author read** is what the site asks the index for while a rule runs, in the author's place, or in a connector's.

## Word of a change

1. While a site has a rule that is on and starts at Connected Content Changed, its room tells the index the whole set
   of its watches: `PUT /app/items/:site/site-sources` `{sources: [{source, author}]}`, at most
   `SITE_SOURCES_MAX` (200). An empty set clears them. A site with no such rule has none, and costs nothing.
2. Every app already tells the index of each content save (an item's summary). When a save moves an item on, or it
   goes to the Trash or comes back, the index looks up the watches on that item and on the folder it is in.
3. For each site found, the index checks that one of the watching authors can open the changed item **at that
   moment**, by the same access rule as anyone's. None can: the site hears nothing, and nothing says so.
4. It then tells livesites: `POST /api/internal/items/:site/shown-changed` `{source, chain?}`. The site gathers what
   it hears; the index does not.

- **A source learns nothing.** No answer, count or name of a site reaches the source's app or the people on it: the
  source's save is answered before any watch is looked up.
- **A site learns only what its author may know.** The notice names the source the site named itself, never the title,
  the editor or what changed.
- A missed notice costs freshness only: the next save, or the next publish, catches up.
- A site in the Trash or archived is told nothing. A purged site's or item's watches go with it, and a closed
  account's with the rest of what is kept for them.

### A change a rule made

A rule may write to an item the site shows (Write a Page in a Knowledgebase). When a step in another app
([cross-app.md](../018-automations/blueprints/cross-app.md)) is about to write to a watched item, the index keeps the
step's chain on its watches; a save heard within `SITE_CHAIN_MS` (2 minutes) carries that chain, so the site's rule
that began it is not started again.

## Reading as the author

`POST /app/items/:site/author-reads`, with livesites' own key:

| Ask                               | Answers                                                                            |
| --------------------------------- | ---------------------------------------------------------------------------------- |
| `{author, ask: 'site'}`           | `{ok: true}`: the author may edit the whole site now                               |
| `{author, ask: 'grant', item}`    | the author's grant on that item, **at View whatever their level**, for ten minutes |
| `{author, ask: 'lookup', items}`  | the items the author can open, as `POST /items/lookup` answers them (at most 60)   |
| `{author, ask: 'folder', folder}` | the articles in that folder the author can open, newest first, at most 60          |

- **Only livesites, only for its own site.** Another app's key is `403 wrong_app`.
- **Checked every time.** Each ask first checks that the author may edit the whole site now (`403 author_no_access`
  when they left the team, lost the link, or their account closed), then the item itself, exactly as if they had
  opened it. An item they can't read, one in the Trash and one that never existed all answer `404`; an archived one
  `409 archived`.
- **An account only.** A guest's id is `400 invalid_read`, never read as an account, and a closed account's is
  `403 author_no_access` from the moment its purge is asked for (`person_purges`), however far the purge has got. A watch
  of theirs is told nothing.
- **A connector is asked for the same way.** A site's rule may show a source nobody has published yet only when the
  person who put it there can open it too
  ([What a rule may publish](../../../../livesites/docs/specs/050-connected-content/connected-content.md#what-a-rule-may-publish)),
  so the site asks as them with these same reads and the same checks: one who no longer edits the whole site is
  `author_no_access`. The index does not know which of the two it is asked for, and trusts the site for neither.
- **Reads only.** The grant is the index's ordinary signed grant (audience the item's app, that one item, the
  author), but always at View, so nothing it opens can write. Only the apps a site shows are granted.
- **Never kept.** The room holds a grant in memory for the length of one run. It is never stored, logged or sent to a
  browser. A person's own token is never kept for a rule.
