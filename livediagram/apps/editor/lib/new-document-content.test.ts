import { describe, expect, it } from 'vitest';
import {
  firstDeck,
  parseStoredPresentation,
  resolveSlide,
  slideFrame,
  type Element,
  type Slide,
  type Tab,
} from '@livediagram/document';
import { TEMPLATE_SLIDES, TEMPLATES, type TemplateKind } from '@livediagram/templates';
import {
  NEW_DOCUMENT_THEME_ID,
  newDocumentPresentation,
  newDocumentTab,
} from './new-document-content';

// What a new document is made of (docs/specs/007-editor/new-document-route.md), and the deck a presented template
// seeds with it (docs/specs/012-collaboration/presentation-mode.md "Decks a template seeds"). Work Tracker 1962: every
// slide of every presented template frames the template's own elements, built as /new builds them.

const PRESENTED = Object.keys(TEMPLATE_SLIDES) as TemplateKind[];

function made(kind: TemplateKind) {
  const tab = newDocumentTab({
    templateKind: kind,
    themeId: NEW_DOCUMENT_THEME_ID,
    tabId: 'tab-1',
  });
  const presentation = newDocumentPresentation(kind, tab);
  const slides = firstDeck(parseStoredPresentation(presentation)).slides;
  return { tab, presentation, slides };
}

type Frame = { x: number; y: number; w: number; h: number };
const overlaps = (frame: Frame, el: Element) => {
  if (el.type === 'arrow') return false;
  const { x, y, width, height } = el as { x: number; y: number; width: number; height: number };
  return (
    x < frame.x + frame.w && x + width > frame.x && y < frame.y + frame.h && y + height > frame.y
  );
};

const labelsOn = (slide: Slide, tab: Tab) =>
  resolveSlide(slide, tab).map((el) => ((el as { label?: string }).label ?? '').split('\n')[0]);

describe('newDocumentPresentation', () => {
  it('seeds no deck for no template, or one nobody presents', () => {
    const blank = newDocumentTab({ templateKind: null, themeId: 'brand', tabId: 'tab-1' });
    expect(newDocumentPresentation(null, blank)).toBeNull();
    expect(made('swot').presentation).toBeNull();
  });

  it.each(PRESENTED)('%s: every slide frames elements the template drew on its tab', (kind) => {
    const { tab, slides } = made(kind);
    expect(slides.map((s) => s.name)).toEqual(TEMPLATE_SLIDES[kind]!.map((s) => s.name));
    const drawn = tab.elements.filter((el) => el.type !== 'arrow');
    for (const slide of slides) {
      expect(slide.tabId).toBe(tab.id);
      const shown = resolveSlide(slide, tab);
      expect(shown.some((el) => el.type !== 'arrow')).toBe(true);
      const frame = slideFrame(slide, tab);
      expect(frame).not.toBeNull();
      expect(frame!.w).toBeGreaterThan(0);
      expect(frame!.h).toBeGreaterThan(0);
      // The frame is on the template's drawing, not on empty canvas beside it.
      expect(drawn.some((el) => overlaps(frame!, el))).toBe(true);
    }
  });

  it('covers every presented template in the catalogue', () => {
    const kinds = new Set(TEMPLATES.map((t) => t.kind));
    for (const kind of PRESENTED) expect(kinds.has(kind)).toBe(true);
  });

  it('presents a new Flowchart as its overview, payment, fulfilment and key', () => {
    const { tab, slides } = made('flowchart');
    expect(slides.map((s) => s.name)).toEqual(['Overview', 'Payment', 'Fulfilment', 'The key']);
    const [overview, payment, fulfilment, key] = slides;
    expect(labelsOn(overview!, tab)).toEqual(
      expect.arrayContaining(['Checkout flow', 'Checkout', 'Order placed', 'Key']),
    );
    expect(labelsOn(payment!, tab)).toEqual(
      expect.arrayContaining([
        'Enter card details',
        'Charge card',
        'Payment OK?',
        'Show card error',
      ]),
    );
    expect(labelsOn(payment!, tab)).not.toContain('In stock?');
    expect(labelsOn(fulfilment!, tab)).toEqual(
      expect.arrayContaining(['In stock?', 'Back-order item', 'Email receipt', 'Order placed']),
    );
    expect(labelsOn(fulfilment!, tab)).not.toContain('Charge card');
    expect(labelsOn(key!, tab)).toEqual(
      expect.arrayContaining(['Key', 'Start or end', 'Process step', 'Document']),
    );
    expect(labelsOn(key!, tab)).not.toContain('Checkout');
  });
});
