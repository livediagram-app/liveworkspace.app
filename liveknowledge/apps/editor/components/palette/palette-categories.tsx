'use client';

// The palette's category catalogue: which categories exist, in band order,
// with the label, blurb and glyph each one wears.
//
// Its own module, holding NO component imports, so anything that needs the list (the mode
// layouts) can import it without pulling in the category
// bodies, and without the import cycle an earlier dialog reached from inside a body once closed.

import {
  BrandsTabIcon,
  ConceptsTabIcon,
  IconsTabIcon,
  ShapesTabIcon,
  WriteTabIcon,
} from '@liveknowledge/ui';

/**
 * The category catalogue's IDENTITY: which categories exist, in band order,
 * with the label, blurb and glyph each one wears. No bodies.
 *
 * Split from `paletteCategoryTabs` because several surfaces need the list and only the palette
 * builds the bodies. A surface that once kept its own copy of the list drifted the moment the
 * palette changed — by the time it was noticed it was offering a Tools category that no longer
 * existed and hiding six that did.
 *
 * Order IS layout: the category bar draws the categories in this order, with a divider
 * where `group` (the band: 0 Common, 1 Structure, 2 Decorate) changes.
 */
export const PALETTE_CATEGORIES: {
  id: string;
  label: string;
  group?: number;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'shapes',
    label: 'Shapes',
    group: 0,
    description: 'Square, circle, diamond, and the flowchart shape vocabulary.',
    icon: <ShapesTabIcon />,
  },
  {
    id: 'write',
    label: 'Write',
    group: 0,
    description:
      'The wordy elements: text styles (Title to Quote), sticky notes and pointer notes.',
    icon: <WriteTabIcon />,
  },
  {
    // Concept graphics (docs/specs/009-elements/concept-graphics.md): the shapes ideas come in, as single elements.
    id: 'concepts',
    label: 'Concepts',
    group: 1,
    description:
      'Concept graphics that lay out their own rows: a layer stack, a pyramid, a funnel, a cycle, a hub and spoke, onion rings, chevrons, a timeline and a Sankey. Add, reorder and retitle rows in place.',
    icon: <ConceptsTabIcon />,
  },
  {
    id: 'icons',
    label: 'Icons',
    group: 2,
    description: 'Single-colour glyphs for any idea.',
    icon: <IconsTabIcon />,
  },
  {
    // Brands (docs/specs/010-palette/brand-icons.md): the everyday SaaS tools a page's process map or tool landscape
    // names.
    id: 'brands',
    label: 'Brands',
    group: 2,
    description:
      'Full-colour marks for the SaaS tools teams use: Jira, Confluence, Slack, Notion, GitHub, Figma, Salesforce and more.',
    icon: <BrandsTabIcon />,
  },
];
