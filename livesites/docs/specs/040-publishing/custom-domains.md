# Custom domains

A Pro site can be served at the team's own domain, `www.example.com`, with HTTPS that turns on by itself. Cloudflare
for SaaS **custom hostnames** carry it: the domain's owner points a DNS record at livesites, Cloudflare checks it,
issues a certificate and sends the domain's traffic to the host ([Hosting](hosting.md)).

## Who and when

- **Pro.** A custom domain is Pro's: the subscription's `customDomains`, a yes or no like Subscribe to Calendar
  ([Subscription](../../../../liveworkspace/docs/specs/019-subscription/subscription.md) "Tiers and limits"). It follows
  the site's owner: the person's tier for their own site, the team's for a team's site. The api decides it on the
  server from the entitlement, never the browser.
- **With Pro off** (`PRO_ENABLED` unset), a deployment that has set custom domains up has them for every site, as the
  legacy limits do; one that has not shows nothing about them.
- **Set up or not.** Nothing calls Cloudflare until `CUSTOM_DOMAINS` is on and the zone id and API token are set
  ("Setting it up"). Until then the api answers `404` on its doors, and the panel still shows the Custom Domain
  section, so an owner knows it is coming, with **Connect Domain** disabled and "Not switched on yet." beside it (Thomas, 2026-12-29: the publish screen "doesn't offer me the pro custom domain").
- **One per site.** A site has at most one custom domain beside its free address (the Free and the custom address
  both serve it). Several domains for one site, and apex redirects, are not in this build.
- **The owner** adds and removes it ([Publishing](publishing.md) "Who may publish"). A site must be published before
  a domain can be added, because the domain serves the live build.

## The panel

The Publish panel's **Custom Domain** section ([Publishing](publishing.md) "The Publish panel" 4), for the owner;
an Editor who is not the owner sees a connected domain's state and nothing else (no records, no **Check Again**), and a
Participant only a domain that is Live ([Publishing](publishing.md) "What a Participant reads").

| Situation                              | The section shows                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Not set up on this deployment          | "Connect a domain you own, like www.example.com.", **Connect Domain** disabled, "Not switched on yet."                                                                                                                                                                                                                              |
| Free, with Pro on                      | The outline Pro badge on the heading, "Connect a domain you own, like www.example.com.", **Connect Domain** visible but disabled, and under the sentence why: "Part of Pro." with **Upgrade**, which opens the account's Subscription settings (the platform's upgrade path), the line Built With's "Pro can hide it. Upgrade" uses |
| Pro (or Pro off), not yet published    | The same sentence, **Connect Domain** disabled, "Publish the site first, then connect your domain."                                                                                                                                                                                                                                 |
| Pro (or Pro off), published, no domain | **Connect Domain**, which opens the field in place (its placeholder `www.example.com`, no label over it), **Connect** and **Cancel**                                                                                                                                                                                                |
| A domain connected                     | Its card: the hostname, a status chip, the sentence for its state, the records, and its actions                                                                                                                                                                                                                                     |

On Free the button stays where Pro has it, greyed with its reason, rather than giving way to an Upgrade button (Thomas,
2026-12-30, decision 1A: keep Connect Domain visible but disabled for those not on Pro, with a reason).

The card's **status chip** says the state in one word, its sentence the detail ("States" below):

| State               | Chip          | Colour |
| ------------------- | ------------- | ------ |
| Waiting for DNS     | **Pending**   | amber  |
| Issuing Certificate | **Verifying** | cyan   |
| Live                | **Active**    | green  |
| DNS Error           | **Problem**   | red    |
| Certificate Error   | **Problem**   | red    |

While it is not Active the card shows the records to add as a table (Type, Name, Value), each value with its own
**Copy**, then **Copy Record** (**Copy Records** when there are two) for all of them, **Check Again**, "checked 2 minutes ago",
and how many days are left before an unconnected domain is released ("A domain that never connects is released"
below). Active shows **Open**.
**Remove** (the owner) asks first, in the card: "Remove www.example.com? The site goes back to its free address."

## The domain

- A domain is a full hostname with at least one dot below its registrable part: `www.example.com`,
  `shop.example.co.uk`. A bare domain (`example.com`) is refused with the reason and what to do: "Use
  www.example.com, and set example.com to forward to it at your domain provider." (Pointing an apex at a CNAME
  needs a DNS provider that flattens it, and Cloudflare for SaaS's apex proxying is an Enterprise feature.)
- Lower-cased, trimmed, a trailing dot dropped, punycode for international names; at most 253 characters, each label
  at most 63. Never a hostname under `SITES_DOMAIN` (free addresses' internal keys) or one of the platform's own
  domains.
- **Unique across livesites.** A domain another site holds is refused ("www.example.com is already connected to
  another livesites site."). Removing it frees it at once.

## The record

What the panel asks the domain's owner to add at their DNS provider:

| Type  | Name                                          | Value                                        |
| ----- | --------------------------------------------- | -------------------------------------------- |
| CNAME | `www` (the label before the registrable part) | `sites.livesites.app` (`SITES_CNAME_TARGET`) |

- When Cloudflare asks for ownership proof by TXT (it does when the domain is already proxied by another Cloudflare
  account), the panel adds the TXT row Cloudflare names (`_cf-custom-hostname.www.example.com`, its value) under the
  CNAME, and says why.
- Each row's value has **Copy**; **Copy Record** copies the whole record as text (**Copy Records** with the TXT row too).
- Certificates are validated over HTTP once the CNAME is in place, so no record beyond the CNAME is usually needed.

## States

A domain is always in exactly one state, read from Cloudflare's custom hostname and its certificate:

| State                   | Means                                                                                                                                | Panel says                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Waiting for DNS**     | Cloudflare can't see the record yet (`pending`, ownership not verified)                                                              | "Can't see the DNS record yet · checked 2 minutes ago", the record, Copy Record, Check Again                                                                            |
| **Issuing Certificate** | The record is seen; the certificate is being issued (`pending_validation`, `pending_issuance`, `pending_deployment`, `initializing`) | "Found the record. Turning on HTTPS, usually a few minutes."                                                                                                            |
| **Live**                | Hostname `active` and certificate `active`                                                                                           | "Live · your domain", Copy, Open                                                                                                                                        |
| **DNS Error**           | Cloudflare reports a problem with the record                                                                                         | What is wrong and what to change, from its message ("The record points to example.net, not sites.livesites.app. Change its value to sites.livesites.app."), Check Again |
| **Certificate Error**   | Validation timed out or the CA refused (`validation_timed_out`, `issuance_timed_out`, `deleted`, `expired`)                          | "HTTPS couldn't be turned on." with the reason, and **Try Again** (asks Cloudflare to validate again)                                                                   |

- Cloudflare's own words are mapped to sentences in livesites's voice; an unknown message is shown as Cloudflare
  wrote it, after "Cloudflare says:".
- **Check Again** asks Cloudflare for the hostname's status now, at most once every 10 seconds per domain; the api
  also checks a domain that is not Live whenever its panel is open, every 30 seconds, and stops at Live.
- The site's history notes when a domain went Live.

### A domain that never connects is released

A domain claims its hostname across livesites the moment it is added, so one left unverified would keep anyone else
(the domain's real owner among them) from connecting it. A domain that has **not gone Live within 7 days** of being
added is released (Thomas, 2026-12-29): the api's daily sweep (the scheduled handler, wrangler.toml's one cron at 03:00
UTC) deletes its custom hostname at Cloudflare, as **Remove** does, and frees the hostname, so it goes within a day of
its seventh. A domain that has been Live once is never released this way, whatever its state later (a record changed
at the DNS provider shows DNS Error and waits for its owner). Adding the same domain again starts a new 7 days. A
Cloudflare that can't be reached keeps the claim for the next day's sweep, so no hostname is left at Cloudflare with
nothing in livesites holding it.

While it waits the card says how long is left, after the state's sentence: "6 days left to connect it, then it's
released." ("1 day left …" on its last day, "Released at the next check" once it is past its seventh).

## Primary address

While a custom domain is Live it is the site's **primary address**: the pages' canonical links, `og:url` and the
sitemap name it, and the free address redirects (`301`) to it, path kept (`/live/<name>/menu` to
`https://www.example.com/menu`). The custom domain serves the build at its root, the free address under
`/live/<name>`: the same files, with the host fitting their paths to each ([Hosting](hosting.md) "Serving under
`/live/<name>`"), so a switch never needs a rebuild beyond the canonical links. While it is not Live the free address
is primary and serves the site itself. The switch happens at the next publish, which the panel offers ("Publish to make
www.example.com the main address").

## Removing a domain

**Remove Domain** (owner) deletes the custom hostname at Cloudflare and frees the domain; the free address becomes
primary again at once (it stops redirecting), and canonical links follow at the next publish. A site that is
unpublished keeps its domain, and so does one in the Trash, which serves "This site isn't published" there as at its
free address ([Publishing](publishing.md) "A site in the Trash"), and so does one on hold; one that is deleted or taken
down has its domain removed with it. There the domain is freed at once even when Cloudflare can't be reached, and the
daily run deletes the hostname left behind, unless a site has added it again by then. A takedown that is undone does not
bring the domain back: the owner adds it again ([Abuse](abuse.md) "Takedown"). A domain that never went Live is released after 7 days (above).

## Setting it up (owner only)

1. A **Cloudflare for SaaS** subscription on the `livesites.app` zone.
2. The **fallback origin**: a proxied DNS record `sites.livesites.app` (an `AAAA` to `100::`, Cloudflare's
   "originless" address), set as the zone's custom hostname fallback origin.
3. An **API token** with `SSL and Certificates: Edit` on the zone only, as the api's secret `CLOUDFLARE_SAAS_TOKEN`
   (`wrangler secret put`), never in a file.
4. Then **one change to the repo**, merged and shipped by Deploy Production:
   - `CUSTOM_DOMAINS = "true"` and `SAAS_ZONE_ID` (the zone's id) in the top-level `[vars]` of `apps/api/wrangler.toml`;
   - the host Worker's **route** `*/*` on the zone, uncommented in `apps/host/wrangler.toml`, so custom hostnames reach
     it (the platform's own hostnames are Worker custom domains, which take precedence over routes).

The order matters: until step 1 is done Cloudflare refuses a `*/*` route ("You cannot use a wildcard host without
Cloudflare for SaaS", code 10022), which fails the host's deploy and, with it, the whole of Deploy Production. So the
route is not in the repo while custom domains are off, and `apps/host/src/custom-domains-route-guard.test.ts` fails when it is
there with `CUSTOM_DOMAINS` off or missing with it on.

Turning custom domains off again is the same change undone, then deleting the route in the dashboard (the zone's Workers
Routes): `wrangler deploy` leaves the routes a config no longer names.

Staging uses its own fallback origin (`sites-staging.livesites.app`) on the same zone, its own token, and the same
steps with `--env staging` and `[env.staging.vars]`, except the route: the staging host never has one (its free
addresses come through the staging router's binding, and `*/*` on the zone is production's), so a custom domain on
staging is set up and checked but not served.
