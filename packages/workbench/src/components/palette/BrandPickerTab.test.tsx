// @vitest-environment jsdom
// The Brands tab (docs/specs/010-palette/brand-icons.md) and the Technology tab share their mark grid: each mark adds
// on click and drags as a Technology mark. Opening the Brands tab is what fetches its marks.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ensureCoreIconCatalogs } from '../../lib/icon-registry';
import { createBrandPickerTab } from './BrandPickerTab';
import type { CategoryBrowserProps, PaletteIconButtonProps } from './category-browser-types';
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

// A stand-in for an editor's browse: its groups as headings, then the query's results (or every group's items).
function Browser<T>(props: CategoryBrowserProps<T>): ReactNode {
  if (props.loading) return <p>{props.loadingMessage}</p>;
  const items = props.query ? props.search(props.query) : props.categories.flatMap((c) => c.items);
  return (
    <div>
      {props.categories.map((c) => (
        <h3 key={c.id}>{c.label}</h3>
      ))}
      <p>{props.searchInput.ariaLabel}</p>
      {props.renderItems(items)}
    </div>
  );
}

const deps = {
  dndMime: MIME,
  IconButton,
  TechIconArt: ({ iconId }: { iconId: string | undefined }) => <rect data-id={iconId} />,
  PaletteCategoryBrowser: Browser as never,
};

describe('BrandPickerTab', () => {
  const { BrandPickerTab, brandBrowseGroups } = createBrandPickerTab(deps);

  it('fetches its marks when it opens, then lists them by group and adds one on click', async () => {
    // Before the Brands chunk lands, the groups are there but empty, with no artwork for their tiles.
    expect(brandBrowseGroups().every((g) => g.items.length === 0 && g.icon === null)).toBe(true);
    const add = vi.fn();
    render(<BrandPickerTab addBrandIcon={add} query="" setQuery={() => {}} />);
    expect(screen.getByText('Loading brands…')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Work management' })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Jira Logo' }));
    expect(add).toHaveBeenCalledWith('brand-jira');
    const chat = brandBrowseGroups().find((g) => g.id === 'chat');
    expect(chat?.items.length).toBeGreaterThan(0);
    expect(chat?.icon).not.toBeNull();
  });

  it('searches by alias and drags a mark as a Technology mark', async () => {
    render(<BrandPickerTab addBrandIcon={() => {}} query="JIRA" setQuery={() => {}} />);
    const jira = await screen.findByRole('button', { name: 'Add Jira Logo' });
    const setData = vi.fn();
    fireEvent.dragStart(jira, { dataTransfer: { setData, effectAllowed: '' } });
    expect(setData).toHaveBeenCalledWith(MIME, 'brand-jira');
    expect(screen.queryByRole('button', { name: 'Add Slack Logo' })).toBeNull();
  });
});

describe('TechPickerTab on the shared grid', () => {
  it('still adds a Technology mark on click', async () => {
    await ensureCoreIconCatalogs();
    const { TechPickerTab } = createTechPickerTab(deps);
    const add = vi.fn();
    render(
      <TechPickerTab
        addTechIcon={add}
        techQuery="lambda"
        setTechQuery={() => {}}
        techResults={[
          {
            id: 'aws-lambda',
            label: 'Lambda',
            provider: 'aws',
            keywords: '',
            color: '#ED7100',
            glyph: '',
          },
        ]}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Add Lambda' }));
    expect(add).toHaveBeenCalledWith('aws-lambda');
  });
});
