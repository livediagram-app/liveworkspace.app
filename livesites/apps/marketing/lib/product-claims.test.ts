import { describe, expect, it } from 'vitest';

import { COMPARISONS } from './alternatives';
import { faqAnswerText } from '@liveworkspace/marketing-site/lib/faq';
import { FAQ_CATEGORIES } from './faq-content';
import { LANDING_SECTIONS } from './landing-content';

// Claims marketing once made that the product has since outgrown or never matched. Each phrasing
// here was live copy, found false against the product; the test keeps it from coming back on any
// page: the landing page, the FAQ, and every comparison and its card (packages/comparisons/README.md
// "Golden rule").
// `ownOnly` claims are checked where the copy speaks for livesites alone (the landing page and the FAQ): a comparison
// rightly says its rival has a CMS, an app market or A/B tests.
const FALSE_CLAIMS: { pattern: RegExp; why: string; ownOnly?: true }[] = [
  {
    pattern: /read-only,? (?:live-updating )?iframe|read-only iframe embed for any share link/i,
    why: 'an editor link embeds an editable canvas (docs/specs/013-workspace/embeds.md)',
  },
  {
    pattern: /imports? (?:a |your )?markdown|markdown (?:outline )?import/i,
    why: 'the editor imports a livesites JSON export only (help: tabs/import-tabs)',
  },
  {
    pattern:
      /imports? (?:a |an |your )?(?:mermaid|excalidraw|draw\.io|\.drawio|drawio|microsoft whiteboard)|(?:excalidraw|draw\.io|drawio|whiteboard) import|\.excalidraw in|paste an excalidraw/i,
    why: 'the editor imports a livesites JSON export only (help: tabs/import-tabs)',
  },
  {
    pattern: /no Figma integration/i,
    why: 'a Figma link embeds live on the canvas (the Embed element)',
  },
  {
    pattern: /as large as it needs to be|no limits on designs/i,
    why: 'a tab is capped at 10,000 elements; only plan limits are absent',
  },
  {
    pattern:
      /no paid tier|no plan to (?:introduce|add) one|no billing anywhere|nothing to upgrade to|per-seat pricing|every user gets it|free forever|ever move behind a paywall|every feature is free for everyone/i,
    why: 'Pro is a paid tier that raises a few limits (liveworkspace/docs/specs/019-subscription/subscription.md)',
  },
  {
    pattern: /export any tab[^.]*mermaid/i,
    why: 'Pages tabs export PDF, PNG, SVG and JSON only',
  },
  {
    pattern:
      /any tab (?:out )?as[^.]*(?:markdown|excalidraw)|\.excalidraw (?:file|scene)? ?out|(?:as|to) an? \.?excalidraw (?:file|scene)/i,
    why: 'the editor exports PDF, PNG, SVG and JSON only',
  },
  {
    pattern: /undo never reaches|only rewinds your own changes, never/i,
    why: 'undo puts back an element you both changed as you had it (help: canvas/undo)',
  },
  {
    pattern: /live state of every part of the service/i,
    why: 'the status page is a static snapshot, not a live probe',
  },
  {
    pattern: /nothing is sent to a server/i,
    why: 'imported images go through the image upload pipeline',
  },
  {
    pattern: /AI assistance|AI panel|ask and clean|clean mode|assistant in the editor/i,
    why: "the editor's only AI is Ask AI in Tools, which answers about the open item and changes nothing; AI that edits connects over MCP (liveworkspace/docs/specs/020-ask/ask.md)",
  },
  {
    pattern:
      /imports? (?:a |your )?(?:site |pages )?from (?:Webflow|Squarespace|Wix|Framer)|(?:Webflow|Squarespace|Wix|Framer) importer/i,
    why: 'livesites imports no other builder’s site (docs/specs/002-project-scope; comparisons in @liveworkspace/comparisons)',
    ownOnly: true,
  },
  {
    pattern:
      /(?<!no |not |without (?:an? )?)(?:built-in|its own|livesites'?s?) (?:online store|checkout|payments|bookings)|sell (?:products|online) (?:in|with) livesites/i,
    why: 'e-commerce beyond a link out is out of scope (docs/specs/002-project-scope)',
    ownOnly: true,
  },
  {
    pattern:
      /(?<!no |not |without (?:a |an )?)(?:members'? area|visitor accounts|site members can sign in)/i,
    why: 'visitor accounts are out of scope: a published site has no sign-in (docs/specs/002-project-scope)',
    ownOnly: true,
  },
  {
    pattern: /(?<!no |not |without (?:a |an )?)(?:CMS collections|a CMS of its own|built-in CMS)/i,
    why: 'content comes from the team’s own apps (connected content), not a CMS in livesites',
    ownOnly: true,
  },
  {
    pattern: /(?<!no |not |without )(?:A\/B test(?:s|ing)?|built-in analytics|visitor analytics)/i,
    why: 'livesites adds nothing to a published site to measure visitors (040-publishing "Speed")',
    ownOnly: true,
  },
  {
    pattern:
      /(?<!no |not |without (?:an? )?)(?:app market(?:place)?|plugin store|theme marketplace)/i,
    why: 'plugins and a theme marketplace are out of scope (docs/specs/002-project-scope)',
    ownOnly: true,
  },
  {
    pattern: /(?<!can'?t |cannot |not )export (?:the |your )?site'?s? (?:code|HTML)/i,
    why: 'a site exports as livesites JSON and page images, never as code',
  },
  {
    pattern:
      /(?<!can'?t |cannot |not |no )self-host(?:ed|ing)? (?:your|a|the) (?:published )?site/i,
    why: 'published sites are served by livesites’s host only',
  },
  {
    pattern: /(?:in|into|to) (?:multiple|several|many) languages|localis(?:ed|ation) built in/i,
    why: 'a site has one language; localisation is not built',
    ownOnly: true,
  },
  {
    pattern: /no paid plan|everything (?:is )?free(?!.*Pro)/i,
    why: 'Pro is a paid plan, and custom domains need it',
  },
];

const copy: { where: string; text: string }[] = [
  ...COMPARISONS.alternatives.map((a) => ({
    where: `alternatives/${a.slug}`,
    text: JSON.stringify(a),
  })),
  ...FAQ_CATEGORIES.flatMap((c) =>
    c.items.map((i) => ({ where: `faq: ${i.q}`, text: faqAnswerText(i) })),
  ),
  ...LANDING_SECTIONS.flatMap((s) =>
    s.items.map((i) => ({ where: `landing/${s.id}: ${i.title}`, text: i.description })),
  ),
];

describe('product claims in marketing copy', () => {
  it('reads every page it guards', () => {
    expect(copy.length).toBeGreaterThan(50);
  });

  for (const { pattern, why, ownOnly } of FALSE_CLAIMS) {
    it(`never claims ${pattern.source}: ${why}`, () => {
      const hits = copy
        .filter((c) => !(ownOnly && c.where.startsWith('alternatives/')))
        .filter((c) => pattern.test(c.text))
        .map((c) => c.where);
      expect(hits).toEqual([]);
    });
  }
});
