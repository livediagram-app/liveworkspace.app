'use client';

// The colour picker's Brand group (docs/specs/011-theme/brand-kit.md "Pickers show the brand first"): the colours of the
// kit the document offers first (its team's, else the person's own), "Brand · <name>", each swatch named "<name>,
// <role>". None outside the editor, for a guest, or with no kit.
import { useMemo } from 'react';
import { BRAND_ROLE_LABELS } from '@liveworkspace/settings/brand-kit';
import type { ColourOption } from '@liveworkspace/workbench/components/colour/colour-options';
import { useDocumentBrandKit } from '@/lib/brand-kit/useDocumentBrandKit';

export function useBrandColourGroup(): {
  heading: string;
  options: readonly ColourOption[];
} | null {
  const offered = useDocumentBrandKit();
  return useMemo(() => {
    if (!offered || offered.kit.colours.length === 0) return null;
    const seen = new Set<string>();
    const options: ColourOption[] = [];
    for (const c of offered.kit.colours) {
      if (seen.has(c.hex)) continue;
      seen.add(c.hex);
      options.push({ id: c.hex, colour: c.hex, label: `${c.name}, ${BRAND_ROLE_LABELS[c.role]}` });
    }
    return { heading: `Brand · ${offered.label}`, options };
  }, [offered]);
}
