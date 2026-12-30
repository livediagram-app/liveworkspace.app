# The Website embed

An **Embed** provider that frames any `http(s)` address on the canvas, next to
the named ones (YouTube, Vimeo, Loom, Figma, Google Docs; see
[More than YouTube](embed-providers.md)).

Type `https://www.bbc.co.uk`, press **Load embed**, and the page renders inside
the element.

## Resolution order

`embedTargetFor` ends in a catch-all returning `provider: 'website'` with
the URL passed through untouched. Three things about where it sits:

- **Last.** Every named provider still wins on its own hosts, so a YouTube link
  is still a YouTube player and not a framed watch page.
- **Not reached by a malformed link for a provider we DO know.** `vimeo.com/nonsense`
  still returns `null`, because "that isn't a Vimeo video" is a more useful
  answer than silently framing a 404 page. Only hosts we have no opinion about
  reach the catch-all. A YouTube link with no video in it (a channel, a playlist) is
  refused the same way: YouTube will not be framed, so it would only come up blank.
- **`http(s)` only**, as for the named providers. A `javascript:` or `data:` URL is refused
  before the catch-all can see it. With a catch-all in place this is the
  property that matters most: it must not become a way in.

A lookalike host (`evil-vimeo.com`) resolves as an anonymous **website**, never
as the provider it imitates. It is still framed, because the user typed it and
framing an address is the feature; it just never gets to wear Vimeo's name.

## The label is the host

`bbc.co.uk`, not the word "Website". A card that names what it holds is worth
having; a row of three cards all reading "Website" is not.

## Sandbox

The website iframe carries
`sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"`.
The named providers carry no sandbox, because it breaks several of them and
those hosts were chosen deliberately.

The permission that matters is the one **absent**: `allow-top-navigation`.
Without it a framed page cannot navigate the editor tab out from under the
user, which is the one thing an "embed any URL" feature must not allow.
Scripts and forms stay on, since a page without them is not a page.
`allow-same-origin` is safe here: it means same-origin with the framed site,
which is never us.
