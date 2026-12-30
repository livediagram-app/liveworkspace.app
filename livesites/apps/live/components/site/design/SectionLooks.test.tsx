// @vitest-environment jsdom
// A section's Template (docs/specs/004-interface-design/site-editor.md "Right panel", Template): its kind's variants
// as live thumbnails two across, each named inside its tile, the one in use pressed; choosing another swaps to it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blankSite, variantsOf } from '@livesites/templates/site';
import type { SiteSection } from '@livesites/design/site';

const swap = vi.fn();
vi.mock('../useSectionActions', () => ({ useSectionActions: () => ({ swap }) }));
vi.mock('../bar/SectionThumb', () => ({
  default: ({ previewKey, plateHeight }: { previewKey: string; plateHeight?: number }) => (
    <span data-thumb={previewKey} data-height={plateHeight} />
  ),
}));

import { SectionLooks, TEMPLATE_THUMB_PX } from './SectionLooks';

afterEach(() => {
  cleanup();
  swap.mockReset();
});

const site = blankSite('Shop');
const kind = 'pricing';
const variants = variantsOf(kind);
const section = { id: 's1', kind, variant: variants[0]!.id } as SiteSection;

describe('Template', () => {
  it('draws every variant as a thumbnail tile, two across, named inside it', async () => {
    render(<SectionLooks site={site} section={section} />);
    expect(document.querySelector('[data-template-grid]')!.className).toContain('grid-cols-2');
    const tiles = [...document.querySelectorAll<HTMLElement>('[data-template-tile]')];
    expect(tiles.map((t) => t.getAttribute('aria-label'))).toEqual(variants.map((v) => v.label));
    for (const [i, t] of tiles.entries()) {
      expect(t.textContent).toBe(variants[i]!.label);
      // Its name sits optically centred in its band, trimmed to its cap band, and wraps rather than clips.
      expect(t.querySelector('.text-optical-line')).toBeTruthy();
    }
    // Each picture is the gallery's, at one height.
    const thumbs = await screen.findAllByText('', { selector: '[data-thumb]' });
    expect(thumbs.map((t) => t.getAttribute('data-thumb'))).toEqual(variants.map((v) => v.id));
    expect(thumbs.every((t) => t.getAttribute('data-height') === String(TEMPLATE_THUMB_PX))).toBe(
      true,
    );
  });

  it('presses the one in use and swaps to another', () => {
    render(<SectionLooks site={site} section={section} />);
    const [first, second] = [...document.querySelectorAll<HTMLElement>('[data-template-tile]')];
    expect(first!.getAttribute('aria-pressed')).toBe('true');
    expect(second!.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(first!);
    expect(swap).not.toHaveBeenCalled();
    fireEvent.click(second!);
    expect(swap).toHaveBeenCalledWith('s1', variants[1]!.id);
  });

  describe('of a Cards section', () => {
    const cards = (variant: string, sheet?: string) =>
      ({
        id: 's2',
        kind: 'cards',
        variant,
        source: { kind: 'cards', show: 'grid', ...(sheet ? { sheet } : {}) },
      }) as SiteSection;
    const tile = (name: string) => screen.queryByRole('button', { name });

    it('offers Reminders for a plan’s cards and never for a sheet', () => {
      render(<SectionLooks site={site} section={cards('cards.connected')} />);
      expect(tile('Reminders')).toBeTruthy();
      cleanup();
      render(<SectionLooks site={site} section={cards('cards.connected', 'sheet1')} />);
      expect(tile('Reminders')).toBeNull();
      expect(tile('List')).toBeTruthy();
    });

    it('presses List for a sheet already set to Reminders', () => {
      render(<SectionLooks site={site} section={cards('cards.checklist', 'sheet1')} />);
      expect(tile('List')!.getAttribute('aria-pressed')).toBe('true');
    });
  });
});
