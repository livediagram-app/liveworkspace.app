# Marketing assets

Text and media assets for promoting livesites: directory listings, launch
posts, social copy, screenshots, and logos. This folder is for outbound
material only. The product source of truth stays in [`docs/specs/`](../docs/specs/), and
developer docs stay in [`docs/`](../docs/).

Every claim here must map to a shipped feature. If a feature changes, fix the
copy in the same change, the same way [Marketing site](../docs/specs/019-marketing/marketing-site.md)
governs the landing page. When in doubt about what is shipped, read
[Build phase](../docs/specs/005-project-roadmap/prototype-scope.md).

## Layout

```
marketing/
  README.md              this file
  copy/
    taglines.md          short one-liners by character budget
    descriptions.md      blurbs by word / character budget
    tags.md              one-word tags / keywords by platform
    facts.md             the canonical fact sheet copy is built from
  media/                 logos, screenshots, social cards (see media/README.md)
```

## House style

- **Voice**: plain, concrete, a little understated. Describe what the product
  does, not how amazing it is.
- **No em dashes.** Use commas, colons, or parentheses.
- **The hook is "no sign-in wall"**: open a link, build together, publish.
  Lead with it. Publishing itself asks for a free account, so never say a site
  goes live without one.
- **Say what it makes**: websites. The site pitch, `SITE_PITCH` in
  `packages/ui/src/site.ts`, reads "a real-time website builder that publishes
  from what your team already makes". Logos, wireframes, photos and 3D models
  are livedesign's; never claim them here, except a design placed on a site.
- **Don't overclaim.** Only what the fact sheet lists as shipped.
- **Free means free.** MIT-licensed, almost every feature on the free plan, no
  trial. Say so where the format allows. Don't claim there is no paid tier
  (Pro exists: it adds a few features and raises limits), and don't lead with Pro.
- **Brand color** is cyan, `#06b6d4`; text and fills in it use `#155e75` (`brand-500` and `brand-700` in
  `packages/tailwind-config/theme.css`).
