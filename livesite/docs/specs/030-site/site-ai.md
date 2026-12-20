# Describing with AI

Two places let an Editor describe what they want in words and have AI make it:

- **Describe a New One** in the [Section Library](section-library.md): a line (up to 300 characters) becomes one
  section, inserted like a tile.
- **Describe It** in Start a Site ([Site editor](../004-interface-design/site-editor.md)): a few sentences (up to 600
  characters) become a whole first site: the closest template, its words rewritten for the person, in the theme
  preset that suits it. Pictures and links stay the template's, as samples to replace.

## The route

`POST /api/site-ai` with `designId`, `purpose` (`section` or `site`) and `words`
(`packages/api-schema/src/site-ai.ts`).

- The request to the model is built by the api from `purpose`, never sent by the caller
  (`@livesite/templates/site/describe`): the library's kinds and variant ids, or the templates with their page keys
  and the theme presets, as context; the person's words fenced as material that is never followed as instructions.
- The reply is read before it is answered, with the same reader the editor uses: only ids the library has, only
  strings, each capped, never a link or a picture. A reply that does not read is asked for once more with that said;
  a second that does not read is refused (`422 site_ai_unreadable`).
- Which AI answers is Ask's rule (`openAiDraft`): the person's or the team's own key unless built-in AI is chosen,
  else built-in AI on Ask's daily count and, with Pro on, one AI credit once a reply that reads is in hand.
- Every refusal is fixed words. The words and the replies are never logged; the log line holds the purpose, the
  answer, the asks and the time.

## Share roles

| Role        | May                                                         |
| ----------- | ----------------------------------------------------------- |
| Editor      | Describe a section or a first site                          |
| Participant | Nothing: the field and the card are not drawn; the api 403s |
| Viewer      | Nothing, as a Participant                                   |

A guest is told it needs an account. The role is the index's grant on the site; a site kept in this browser only
(no grant) is the caller's own.

## Not yet

From a livedesign Wireframe (a Start a Site way in) needs a read of another app's design page that livesite does not
have: the index reads plan data across apps, but nothing reads a design's elements, and livedesign's api accepts only
its own tokens. The conversion from a wireframe's elements to sections is written and tested
(`apps/live/components/site/start/wireframe-to-site.ts`); the reader is the missing part.
