// @vitest-environment jsdom
// The Icons category's Brands and Tech sides (docs/specs/010-palette/brand-icons.md, technology-icons.md) share their
// mark grid: each mark adds on click and drags as a Technology mark. The groups fill once the marks' chunks land.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ensureBrandIcons, ensureCoreIconCatalogs } from '../../lib/icon-registry';
import { searchBrandIcons } from '../../lib/brand-icons';
import { createBrandPickerTab } from './BrandPickerTab';
import type { PaletteIconButtonProps } from './category-browser-types';
import { createTechPickerTab } from './TechPickerTab';

afterEach(cleanup);

const MIME = 'application/x-test-tech-icon';

function IconButton({ label, onClick, onDragStart, children }: PaletteIconButtonProps) {
  return (
    <button type="button" aria-label={label} onClick={onClick} draggable onDragStart={onDragStart}>
      {children}
    </button>
  );
}

const deps = {
  dndMime: MIME,
  IconButton,
  TechIconArt: ({ iconId }: { iconId: string | undefined }) => <rect data-id={iconId} />,
};

describe('the Brands side', () => {
  const { BrandGrid, brandBrowseGroups } = createBrandPickerTab(deps);

  it('has empty groups until its marks land, then lists them by group and adds one on click', async () => {
    // Before the Brands chunk lands, the groups are there but empty, with no artwork for their tiles.
    expect(brandBrowseGroups().every((g) => g.items.length === 0 && g.icon === null)).toBe(true);
    await ensureBrandIcons();
    const work = brandBrowseGroups().find((g) => g.id === 'work');
    expect(work?.label).toBe('Work management');
    expect(work?.icon).not.toBeNull();
    const add = vi.fn();
    render(<BrandGrid icons={work!.items} addBrandIcon={add} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add Jira Logo' }));
    expect(add).toHaveBeenCalledWith('brand-jira');
  });

  it('drags a mark as a Technology mark, in a grid that scrolls itself unless the pane does', async () => {
    await ensureBrandIcons();
    const { container } = render(
      <BrandGrid icons={searchBrandIcons('JIRA')} addBrandIcon={() => {}} />,
    );
    const jira = await screen.findByRole('button', { name: 'Add Jira Logo' });
    const setData = vi.fn();
    fireEvent.dragStart(jira, { dataTransfer: { setData, effectAllowed: '' } });
    expect(setData).toHaveBeenCalledWith(MIME, 'brand-jira');
    expect(screen.queryByRole('button', { name: 'Add Slack Logo' })).toBeNull();
    expect((container.firstElementChild as HTMLElement).className).toContain('max-h-72');
    cleanup();
    const unbounded = render(
      <BrandGrid icons={searchBrandIcons('JIRA')} addBrandIcon={() => {}} bounded={false} />,
    );
    expect((unbounded.container.firstElementChild as HTMLElement).className).not.toContain(
      'max-h-72',
    );
  });
});

describe('the Tech side on the shared grid', () => {
  it('groups its marks by provider and adds one on click', async () => {
    await ensureCoreIconCatalogs();
    const { TechGrid, techBrowseGroups } = createTechPickerTab(deps);
    const aws = techBrowseGroups().find((g) => g.id === 'aws');
    expect(aws?.items.some((i) => i.id === 'aws-lambda')).toBe(true);
    expect(aws?.icon).not.toBeNull();
    const add = vi.fn();
    render(<TechGrid icons={aws!.items} addTechIcon={add} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add Lambda' }));
    expect(add).toHaveBeenCalledWith('aws-lambda');
  });
});
