# @liveworkspace/marketing-site

What every product's marketing site has in common, built once. Each product hosts its own site
(`<product>/apps/marketing`) in its own colours and voice; this package holds the pages and pieces
they share, and the app hands over only its words, its art and its data.

```
packages/marketing-site/src
├─ components/
│  ├─ PageHero.tsx, Section.tsx, CtaLink.tsx, LegalRedirect.tsx
│  │                            the page hero, a feature section and its grid, the CTA link, the
│  │                            noindex redirect behind /terms, /privacy and /security
│  ├─ FeatureCategoryHero.tsx, StoryBeat.tsx, OtherCategories.tsx, Breadcrumb.tsx, BreadcrumbJsonLd.tsx
│  │                            the /features/<id> page's hero, links to the other categories and
│  │                            breadcrumb, and the landing page's story beat
│  ├─ PromisePrism.tsx          the promises band told through the brand mark (its cards: lib/promises.ts)
│  ├─ StartDrawingArt.tsx       the Try It card's line illustration
│  ├─ TemplateGallery.tsx, CategoryTiles.tsx, TemplateIndex.tsx
│  │                            the landing page's "Browse every template" band: the open shelf's
│  │                            cards, the folded categories' cards and their templates as plain links
│  ├─ TemplatesHub.tsx, TemplateDetail.tsx, TemplateTile.tsx
│  │                            the template pages: the /templates hub and one page per template
│  │                            (/templates/<kind>), each tile a link to a template's page
│  │                            (`pictureOf`: a product whose templates are photographs, livesites's,
│  │                            shows them as they are, never re-lit; `inside`: what one holds)
│  ├─ privacy/                  the landing page's Privacy band (PrivacySection, handed the product's
│  │                            promises) and its art (PrivacyArt; DataIsYoursArt takes the work's noun)
│  ├─ feature-art/              what every product's card art draws from: shared (Frame, colours, the
│  │                            teammate Cursor), canvas-parts, canvas-marks, page-kit, versatility-parts; the
│  │                            sharing cards, each product its hue and words; and the cards livedesign and
│  │                            livesites share, their words props (page-tiles, together, history, library,
│  │                            other-apps, wireframes, prototype, developers)
│  ├─ ai/                       the Build with AI page (BuildWithAi) and its client picker, code
│  │                            blocks, copy buttons, address card, prompts, capability grid
│  │                            (AiCapabilityGrid), control and help; liveworkspace.app's /ai too
│  ├─ tour/                     each landing hero's tour: TourTrigger (names it) and TourButton (holds the player),
│  │                            TourDialog (VideoDialog, chapters, loading, error), TourPoster (poster, play, length)
│  ├─ together/                 the "Better together" band: each handoff drawn (TogetherArt) with its
│  │                            apps as named chips, the suite features in one band under them
│  ├─ faq/                      the FAQ browser (search, category index), the landing page's FAQ band and the question card
│  └─ licences/                 the /licences page body and its lazy licence texts
├─ lib/
│  ├─ ai-clients.ts             the AI clients as data, bound to a product by aiClients()
│  ├─ faq.ts                    the FAQ's shape, its plain-text answers and its search
│  ├─ tours.ts                  every site's tour: its file, length and chapters (006-media/tours.md)
│  ├─ together.ts               the cross-app cards, their links, togetherFor, handoffSpans, routeFor
│  ├─ template-pages.ts         the template pages' data: pages from a product's templates and copy,
│  │                            related, groups, metadata words, sitemap entries, the preview as a file
│  │                            (template-pages-testing.ts: every product's template pages test)
│  ├─ licences-manifest.ts      reads generated/licences.json at build time
│  ├─ site-facts.ts             what each root layout tells search engines: its default metadata and JSON-LD
│  ├─ brand-contrast-testing.ts every product's brand contrast test, handed its palette and band colours
│  ├─ legal-moved.ts            the /terms, /privacy and /security stubs' metadata and words, by product
│  ├─ view-transition-guard.ts  the inline script that skips a transition into another app
│  ├─ hero-fan-boot.ts          the inline script that deals the hero fan's shuffled hand
│  ├─ silent-sign-in.ts         the inline script that signs a liveworkspace session in once the page is idle
│  └─ eyebrow, band-classes, feature-anchor, shelf-scroll
├─ css/                         hero-fan, hero-tall (the landing hero's screen-filling height),
│                               promises, page-motion and licences stylesheets, and feature-art/ (the card art's loops, for the
│                               products whose art uses them)
└─ guards/                      the source guards, run over every product's marketing app and this
                                package (optical, touch targets, dark borders, rail, motion, size)

<product>/apps/marketing
├─ app/ai/page.tsx              wraps BuildWithAi in its header and footer, with its own words and art
│                               (liveworkspace.app's too: liveworkspace/apps/site/app/ai, for every app)
├─ lib/ai-clients.ts            AI_PRODUCT (its name, MCP_URL, hosted MCP host) and its starter prompts
├─ lib/faq-content.tsx          its questions; components/faq/FaqBrowser.tsx hands them over
├─ lib/template-pages.ts        its template pages from its gallery, its steps and comparison links;
│                               lib/template-copy.ts what each is for and who uses it
├─ app/templates/               the hub, each template's page, its social card and its preview.svg
└─ app/licences/page.tsx        its heading and lede for the licences page
```

The components colour themselves with the app's `brand-*` Tailwind ramp, so the accent is the app's.
Each app's `globals.css` scans `packages/marketing-site/src` with `@source` and imports the shared
stylesheets from `@liveworkspace/marketing-site/css/*`; its `next.config.ts` transpiles the package.
Icons are drawn with `lucideGlyph` from `@liveworkspace/ui`, so the package needs no product's ui.

A product's words stay in the product: its starter prompts, its FAQ, the sentence that says what it
makes, its licences heading. Client components take only what a server page can pass; where the data
holds icons or JSX (the FAQ), the app hands it over from a thin client module of its own.

The guards in `src/guards` read every product's sources, so turbo lists those as this package's test
inputs (`turbo.json`, `@liveworkspace/marketing-site#test`). Each app keeps the tests that check its own
content (its claims, its counts, its help links, its motion budget).

| Product       | Its marketing-site spec                                                             |
| ------------- | ----------------------------------------------------------------------------------- |
| livediagram   | [marketing-site.md](../../livediagram/docs/specs/019-marketing/marketing-site.md)   |
| liveplanner   | [marketing-site.md](../../liveplanner/docs/specs/019-marketing/marketing-site.md)   |
| livedocuments | [marketing-site.md](../../livedocuments/docs/specs/019-marketing/marketing-site.md) |
| livedesign    | [marketing-site.md](../../livedesign/docs/specs/019-marketing/marketing-site.md)    |
| livehuddle    | [marketing-site.md](../../livehuddle/docs/specs/019-marketing/marketing-site.md)    |
| liveknowledge | [marketing-site.md](../../liveknowledge/docs/specs/019-marketing/marketing-site.md) |
| livesites     | [marketing-site.md](../../livesites/docs/specs/019-marketing/marketing-site.md)     |
| livepeople    | [marketing-site.md](../../livepeople/docs/specs/019-marketing/marketing-site.md)    |
