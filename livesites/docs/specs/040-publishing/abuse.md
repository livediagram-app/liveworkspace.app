# Abuse

Free hosting draws phishing and spam ([Scope](../002-project-scope/scope.md) "Risks"). livesites answers it with an
owner who can be reached (publishing asks for an account), limits on publishing ([Publishing](publishing.md)
"Limits"), checks before a publish, a way for anyone to report a site, and a takedown that is one switch.

## Checks before a publish

The build is checked before anything is uploaded ([Publishing](publishing.md) "What a publish is"). On a **free
address** (a site with no Live custom domain, whatever its owner's tier) these refuse a publish:

| Check                      | Refuses                                                                                                   | Says                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Password fields            | Any form field of type password, or labelled or named as a password, passcode or PIN                      | "Published forms can't ask for passwords. Remove the Password field on /login."       |
| Card fields                | Any field labelled or named as a card number, CVV/CVC, expiry or sort code, or with `autocomplete` `cc-*` | "Published forms can't ask for card details. Remove the Card Number field on /order." |
| Brand words in the address | See "Names that look like someone else's"                                                                 | At the address, before a publish                                                      |

On every address, whatever the tier:

- A form's action is the site's own form handling (connected Forms), never a URL the author typed: published forms
  cannot post to a third party.
- No script the author wrote runs on a published page. Custom Code's head snippet is checked: only `<meta>` and
  `<link rel="preconnect|dns-prefetch">` elements are kept; anything else stops the publish with the line it is on.
- A link to `javascript:`, `data:` or `vbscript:` is dropped from the build and the check names it.

## Names that look like someone else's

A free address (`livesites.app/live/<name>`) may not be made to look like another company's sign-in page. A name is refused when, once hyphens
and digits that stand for letters (`0` o, `1` l or i, `3` e, `4` a, `5` s, `7` t) are read as letters, it contains a
brand from the list (`paypal`, `apple`, `icloud`, `google`, `gmail`, `microsoft`, `outlook`, `office365`,
`amazon`, `netflix`, `facebook`, `instagram`, `whatsapp`, `meta`, `coinbase`, `binance`, `metamask`, `chase`,
`wellsfargo`, `bankofamerica`, `hsbc`, `barclays`, `lloyds`, `natwest`, `santander`, `monzo`, `revolut`,
`hmrc`, `govuk`, `irs`, `dhl`, `fedex`, `ups`, `royalmail`, `usps`, `steam`, `roblox`, `docusign`, `dropbox`,
`adobe`, `linkedin`, `twitter`, `stripe`) next to a word from the bait list (`login`, `log-in`, `signin`, `verify`,
`verification`, `secure`, `security`, `account`, `update`, `support`, `wallet`, `recovery`, `unlock`, `billing`,
`refund`, `confirm`, `auth`), or is a brand alone. "This address looks like it belongs to another company. Choose
another." The lists are data (`packages/site-build/src/checks/brand-names.ts`) and grow with what is reported.

A site on a custom domain is not held to this: the domain itself shows whose it is.

## Reporting a site

- Every published page has a small **Report** link at the very end of its footer, in the theme's muted colour
  and size, after the site's own footer content: "Built with livesites · Report" ([Section library](../030-site/section-library.md)
  "Built with livesites"). A Pro owner may turn it off (**Show "Built with livesites"** in the Publish panel or the
  footer's Design panel, taking effect at the next publish; with Pro off, everyone may); a Free owner may not, and
  the api builds it in from the owner's plan whatever the setting says.
- Every address answers `/.well-known/report` (a free address under its own path, `/live/<name>/.well-known/report`)
  with the **Report This Site** page, whether or not the link is shown,
  so a report never depends on the site's own footer ([Hosting](hosting.md) "The Report path").
- The page asks why (Phishing or Fraud, Malware, Spam, Hate or Harassment, Sexual Content, Impersonation, Copyright,
  Something Else), an optional note (500 characters) and an optional email for a reply; it says the site's owner is
  not told who reported it. It has no script: a plain form posting to the api, which answers with a thank-you page.
- Reports are limited per network (5 an hour, IPv4 /24 and IPv6 /56, as the Community's are) and count once per
  network per site.

### What a report does

- Every report is kept 90 days with the site, the reason, the note, the reporter's network hash (never the address)
  and the time, and is sent to the moderation inbox (`ABUSE_EMAIL`) when it is set.
- **A free-address site with reports from 3 networks within 24 hours, at least one for Phishing or Fraud or
  Malware, is held**: it answers **This Site Isn't Available** (`503`) until a moderator looks. Its owner is told by
  email and in the Publish panel ("This site is on hold while we look at a report. We'll email you."). A site on a
  custom domain is never held automatically.
- A moderator then **Restores** the site (the reports are cleared and it serves again) or **Takes It Down**.

## Takedown

- A **takedown** stops a site at every address at once: one write of its state to `taken-down`, which the host answers
  with **This Site Isn't Available** (`451`). No content of the site is shown.
- The site's owner can still open and edit it in the editor; publishing it is refused ("This site was taken down
  for breaking the terms. Reply to our email to ask for a review.") and its custom domain is removed.
- A takedown is made by a moderator through the api's moderation door, behind `MODERATION_TOKEN`
  ([blueprint](blueprints/publish-api.md) "Moderation"). Reversing it (**Restore**) is the same door.
- Every hold, takedown and restore is logged with its reason and who made it.

## Terms

The platform's terms already say a published site is its owner's public content and can be reported and taken down
([Platform registration](../016-platform/platform-registration.md)). The Report page links to them.
