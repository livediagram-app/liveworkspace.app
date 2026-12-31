'use client';

// The element menu's Backdrop (docs/specs/008-canvas/canvas-and-palette.md, docs/specs/011-theme/page-designs.md
// "Backdrop per text box"): the Quick Style bar's Auto, On and Off for the selected texts, in the Text flyout, so the
// menu stays the complete home of every setting. One undo step a pick, the selection's texts alone.

import { backdropOf, type Element, type TextBackdropChoice } from '@livedocuments/document';
import { MenuAccordionSection } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { MenuTile, MenuTileGrid } from '@liveworkspace/workbench/components/primitives/MenuTiles';
import { BackdropGlyph } from '@/components/canvas/quick-style-rows';
import type { ElementStyleOps } from '@liveworkspace/document-editor/lib/element-style-ops';
import { applyQuickBackdrop, QUICK_BACKDROPS } from '@/lib/quick-style';

const TILES: Record<TextBackdropChoice, { label: string; plate: 'drawn' | 'empty' | 'struck' }> = {
  auto: { label: 'Auto', plate: 'empty' },
  on: { label: 'On', plate: 'drawn' },
  off: { label: 'Off', plate: 'struck' },
};

/** The choice every text shares, else null (a mixed selection marks no tile). */
export function sharedBackdrop(texts: readonly Element[]): TextBackdropChoice | null {
  const values = new Set(texts.map((el) => backdropOf(el) ?? 'auto'));
  return values.size === 1 ? [...values][0]! : null;
}

export function BackdropMenuSection({
  texts,
  ops,
  accordion,
}: {
  // The selected texts it sets.
  texts: readonly Element[];
  ops: ElementStyleOps;
  accordion: { open: boolean; onToggle: () => void; flush?: boolean };
}) {
  const value = sharedBackdrop(texts);
  return (
    <MenuAccordionSection
      title="Backdrop"
      icon={
        <BackdropGlyph
          plate={value === 'on' ? 'drawn' : value === 'off' ? 'struck' : 'empty'}
          spark={value === 'auto'}
        />
      }
      {...accordion}
    >
      <MenuTileGrid cols={3}>
        {QUICK_BACKDROPS.map((b) => (
          <MenuTile
            key={b}
            active={value === b}
            label={TILES[b].label}
            icon={<BackdropGlyph plate={TILES[b].plate} spark={b === 'auto'} />}
            onClick={() => ops.commit((el) => applyQuickBackdrop(el, b), 'Backdrop')}
          />
        ))}
      </MenuTileGrid>
      <p className="px-3 pb-1.5 pt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
        Auto follows the page design&rsquo;s contrast guard; On and Off hold whatever the theme or
        design.
      </p>
    </MenuAccordionSection>
  );
}
