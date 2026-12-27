// @vitest-environment jsdom
// The Icons and Stickers browses as the editors build them, through the React Compiler: opened before the catalogue
// chunk lands, their groups fill in as it does (docs/specs/010-palette/stickers.md in each product).
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { ensureIconCatalogs } from '../../lib/icon-registry';
import { getLineArtIconCatalog } from '../../lib/icons';

const { createStickerPickerTab } = await vi.importActual<typeof import('./StickerPickerTab')>(
  './StickerPickerTab?compiled',
);
const { createIconPickerTab } = await vi.importActual<typeof import('./IconPickerTab')>(
  './IconPickerTab?compiled',
);

afterEach(cleanup);

// The browse as each app draws it, cut to the counts of its groups.
const PaletteCategoryBrowser = ({
  categories,
}: {
  categories: readonly { id: string; items: readonly unknown[] }[];
}): ReactNode => <p>{categories.reduce((n, c) => n + c.items.length, 0)} in the groups</p>;

it('fills the groups in once the catalogue lands', async () => {
  const { StickerPickerTab } = createStickerPickerTab({ PaletteCategoryBrowser } as never);
  const { IconPickerTab } = createIconPickerTab({
    PaletteCategoryBrowser,
    categories: [{ id: 'all', label: 'All' }],
    iconsInCategory: () => getLineArtIconCatalog(),
    CatalogIconThumb: () => null,
  } as never);
  const add = () => undefined;
  const both = (loading: boolean) => (
    <>
      <StickerPickerTab
        addSticker={add}
        stickerQuery=""
        setStickerQuery={add}
        stickerResults={[]}
        loading={loading}
      />
      <IconPickerTab
        addIcon={add}
        iconQuery=""
        setIconQuery={add}
        iconResults={[]}
        loading={loading}
      />
    </>
  );
  const { rerender } = render(both(true));
  expect(screen.getAllByText('0 in the groups')).toHaveLength(2);
  await act(async () => {
    await ensureIconCatalogs();
  });
  rerender(both(false));
  expect(screen.queryByText('0 in the groups')).toBeNull();
});
