// What a connected section is given to draw from (docs/specs/024-agents/site-for-agents.md "change_site"): the item's
// link read for the section's kind, or refused with the shape that kind takes.
import {
  CONNECTED_KINDS,
  isConnectedKind,
  parseSource,
  type SectionSource,
  type SiteSection,
} from '@livesites/design/site';
import { isRecord } from '@livesites/design';
import { SiteRefused } from './refused';

export function sourceOf(section: SiteSection, input: unknown): SectionSource {
  const kind = section.kind;
  if (!isConnectedKind(kind))
    throw new SiteRefused(
      'not_allowed',
      `Section ${section.id} is a ${kind} section; connect a connected one (articles, docs, form, design, diagram, cards, deck or infographic: add_section "articles.<variant>" first).`,
    );
  if (!isRecord(input))
    throw new SiteRefused('source_invalid', 'source is the item’s link: { itemId, name, ... }.');
  const parsed = parseSource(kind, {
    show: 'latest',
    count: kind === 'cards' ? 12 : 3,
    pages: [],
    ...input,
    kind,
    app: CONNECTED_KINDS[kind],
  });
  if (!parsed)
    throw new SiteRefused(
      'source_invalid',
      {
        articles:
          'An articles source is { itemId, name, folder?, show: latest|grid|list|featured, count }.',
        docs: 'A docs source is { itemId, name, startTab? }.',
        form: 'A form source is { itemId, name, tabId, code (the form’s 22-character link code), submit? }.',
        design:
          'A design source is { itemId, name, tabId, pages: [up to 12 page ids], show: gallery|showcase }.',
        diagram:
          'A diagram source is { itemId, name, tabs: [1 to 12 tab ids], show: full|framed|split|gallery|zoom|tabs }.',
        cards:
          'A cards source is { itemId, name, board?, column?, type?, hideDone?, sort: board|title|date|newest|changed, count (0 to 100), slots?: { title|subtitle|price|badge|picture|date|body|link: a field id, or "" for none }, show: grid|list|menu|table|board|checklist|agenda }. For a sheet’s rows give sheet, with groupBy?, where? and is?, sortBy? and reverse? (column ids) in place of board, column, type, hideDone and sort.',
        deck: 'A deck source is { itemId, name, slide?, show: slideshow|filmstrip|grid|featured|stack|split }.',
        infographic:
          'An infographic source is { itemId, name, show: full|framed|split|scroll|gallery|lightbox }.',
      }[kind],
    );
  return parsed;
}
