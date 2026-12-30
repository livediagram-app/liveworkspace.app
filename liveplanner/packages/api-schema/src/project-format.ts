// The project format number (docs/specs/016-platform/new-version-prompt.md): the version of the
// stored project shapes. The editor is built with it and the api serves it, from this one
// definition. Bump it only when an older editor can no longer read what the server now serves,
// and with every new card field kind or calculation, form question type, or key in a card type's stored shape (project-format.test.ts holds
// the lists).
//   2: packed stroke points (docs/specs/006-project/stroke-points.md).
//   3: card field kinds older editors refuse the catalogue over (docs/specs/026-plan/item-types.md
//      "Fields from a newer version" keeps them read-only from here on):
//      - Image, Person, Labels, Colour, Checklist, Comments and Votes fields (31 Oct 2026).
//      - Percent and Duration fields (31 Oct 2026).
//      - Rollup, Lookup and Formula calculations (31 Oct 2026).
//      - Date and Time, Date Range and Phone fields (1 Nov 2026).
//   4: the Pull Request field (12 Nov 2026; docs/specs/026-plan/github-pull-requests.md).
//   5: the Risk field (12 Nov 2026; docs/specs/026-plan/item-types.md "Risk"), which editors on 4 keep read-only.
//   6: tab icons, a tab's `glyph` and a type's `detailsGlyph` (14 Nov 2026; docs/specs/026-plan/item-types.md "Tab
//      icons"), and unknown card type keys kept through a save ("Settings from a newer version"); editors on 5 drop them.
//   7: a card type's card templates, `templates` (15 Nov 2026; docs/specs/026-plan/item-types.md "Card templates"),
//      which editors on 6 keep through a save only while they fit the 4 KB cap on unknown keys.
//   8: a card type's card prefix, `prefix` (18 Nov 2026; docs/specs/026-plan/item-types.md "Card number prefixes"),
//      which editors on 6 and 7 keep through a save as an unknown key and do not show.
//   9: a card type's card layout, `layout` (15 Dec 2026; docs/specs/026-plan/item-types.md "Card layouts"), which
//      editors on 6 to 8 keep through a save as an unknown key and open as the one layout they know.
//  10: a tab's Show When, `showWhen`, and a card type's Entry Rules, `entryConditions` (15 Dec 2026;
//      docs/specs/026-plan/card-conditions.md), which editors on 6 to 9 keep through a save as unknown keys and ignore
//      (every tab shows, no move is refused on their screen; the api still refuses it).
//  11: a Card field's plan, `linkPlan`, when it links to another plan's cards (18 Dec 2026;
//      docs/specs/026-plan/item-types.md "Card fields across plans"), which editors on 6 to 10 keep through a save as an unknown
//      key and read as a link to their own plan (its links read Missing card there).
//  12: a form's NPS and Agree or Disagree questions (30 Dec 2026; docs/specs/030-forms/forms.md "Question types"), which
//      editors on 11 and before leave out of a form they read, and so out of one they save.
export const PROJECT_FORMAT = 12;

// Every api response carries the server's number in this header.
export const PROJECT_FORMAT_HEADER = 'X-Liveplanner-Format';

// Reading the number off the wire is liveworkspace's.
export { parseDocumentFormat as parseProjectFormat } from '@liveworkspace/api-schema/document-format';
