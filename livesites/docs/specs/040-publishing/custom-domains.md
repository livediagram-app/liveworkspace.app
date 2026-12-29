# Custom domains

A Pro site can be served at the team's own domain, `www.example.com`, with HTTPS that turns on by itself. Cloudflare
for SaaS **custom hostnames** carry it: the domain's owner points a DNS record at livesites, Cloudflare checks it,
issues a certificate and sends the domain's traffic to the host ([Hosting](hosting.md)).

## Who and when

- **Pro.** A custom domain is Pro's: the subscription's `customDomains`, a yes or no like Subscribe to Calendar
  ([Subscription](../../../liveworkspace/docs/specs/019-subscription/subscription.md) "Tiers and limits"). It follows
  the site's owner: the person's tier for their own site, the team's for a team's site. The api decides it on the
  server from the entitlement, never the browser.
- **With Pro off** (`PRO_ENABLED` unset), a deployment that has set custom domains up has them for every site, as the
  legacy limits do; one that has not shows nothing about them.
- **Set up or not.** Nothing calls Cloudflare until `CUSTOM_DOMAINS` is on and the zone id and API token are set
  ("Setting it up"). Until then the panel shows no custom domain row and the api answers `404` on its doors.
- **One per site.** A site has at most one custom domain beside its free address (the Free and the custom address
  both serve it). Several domains for one site, and apex redirects, are not in this build.
- **The owner** adds and removes it ([Publishing](publishing.md) "Who may publish"). A site must be published before
  a domain can be added, because the domain serves the live build.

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
- Each row has **Copy**; **Copy Record** copies the whole record as text.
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
unpublished keeps its domain; one that is deleted or taken down has its domain removed with it.

## Setting it up (owner only)

1. A **Cloudflare for SaaS** subscription on the `livesites.app` zone.
2. The **fallback origin**: a proxied DNS record `sites.livesites.app` (an `AAAA` to `100::`, Cloudflare's
   "originless" address), set as the zone's custom hostname fallback origin.
3. The host Worker's **route** `*/*` on the zone, so custom hostnames reach it (the platform's own hostnames are
   Worker custom domains, which take precedence over routes).
4. An **API token** with `SSL and Certificates: Edit` on the zone only, as the api's secret `CLOUDFLARE_SAAS_TOKEN`
   (`wrangler secret put`), never in a file. The zone's id goes in `SAAS_ZONE_ID` (a var).
5. `CUSTOM_DOMAINS = "true"` on the api.

Staging uses its own fallback origin (`sites-staging.livesites.app`) on the same zone, its own token, and the same
steps with `--env staging`, except step 3: the staging host has no route at all (its free addresses come through the
staging router's binding), so a custom domain on staging is set up and checked but not served until it is given one.
