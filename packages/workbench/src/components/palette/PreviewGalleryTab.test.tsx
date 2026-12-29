// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CategoryBrowserProps } from './category-browser-types';
import {
  createPreviewGalleryTab,
  PreviewCard,
  PreviewCardGrid,
  type PreviewGalleryGroup,
  type PreviewGalleryItem,
} from './PreviewGalleryTab';
import { DEFAULT_HINT } from './category-flyout-items';

// livediagram's docs/specs/010-palette/palette-top-level-categories.md "Diagrams" (Work Tracker 1922): a gallery of
// preview cards in named groups down the rail, the open group the host's to keep, one search over every group in
// labelled groups, and a footer naming the pointed-at card.

afterEach(cleanup);

const item = (id: string, label: string, description = ''): PreviewGalleryItem => ({
  id,
  label,
  description,
});
const GROUPS: PreviewGalleryGroup<PreviewGalleryItem>[] = [
  {
    id: 'structures',
    label: 'Structures',
    icon: null,
    items: [item('flowchart', 'Flowchart', 'Steps'), item('mind', 'Mind Node')],
  },
  {
    id: 'process',
    label: 'Process',
    icon: null,
    items: [item('sankey', 'Sankey', 'Flows as wide as they carry'), item('funnel', 'Funnel')],
  },
];

// A browse that shows what it was handed: its groups, the open one, the match groups, and the items it renders.
function FakeBrowser<T>(props: CategoryBrowserProps<T>) {
  const q = props.query.trim();
  const open = props.categories.find((c) => c.id === props.openId) ?? props.categories[0];
  const items = q ? props.search(q) : (open?.items ?? []);
  return (
    <div data-open={open?.id} data-gallery={String(!!props.gallery)} data-things={props.things}>
      {props.categories.map((c) => (
        <button key={c.id} type="button" onClick={() => props.onOpen?.(c.id)}>
          {`group ${c.label}`}
        </button>
      ))}
      <input
        aria-label={props.searchInput.ariaLabel}
        value={props.query}
        onChange={(e) => props.onQueryChange(e.target.value)}
      />
      <div data-matches={q ? JSON.stringify(props.matchGroups?.(items)) : ''} />
      <div data-elsewhere={q ? (props.elsewhere?.(q)?.hint ?? '') : ''} />
      <div data-items="">{props.renderItems(items)}</div>
      {/* The rail's unseen sizers, each group drawn for size. */}
      {props.categories.map((c) => (
        <div key={c.id} data-sizer={c.id} aria-hidden>
          {props.renderItems(c.items, true)}
        </div>
      ))}
    </div>
  );
}

const { PreviewGalleryTab } = createPreviewGalleryTab({ PaletteCategoryBrowser: FakeBrowser });

function show(
  group = 'structures',
  onGroup = vi.fn(),
  groups = GROUPS,
  extra: Partial<Parameters<typeof PreviewGalleryTab>[0]> = {},
) {
  const search = (q: string, items: readonly PreviewGalleryItem[]) =>
    items.filter((t) => `${t.label} ${t.description}`.toLowerCase().includes(q.toLowerCase()));
  render(
    <PreviewGalleryTab
      root="Diagrams"
      things="diagrams"
      groups={groups}
      group={group}
      onGroup={onGroup}
      search={search}
      renderCards={(items, onHover, sizing) => (
        <PreviewCardGrid>
          {items.map((t, i) => (
            <PreviewCard
              key={t.id}
              index={i}
              wide={t.id === 'sankey' && !sizing}
              preview={<img alt="" src={`data:${t.id}`} />}
              paper="#fafaf9"
              name={t.label}
              blurb={t.description}
              active={t.id === 'mind'}
              aria-label={t.label}
              onPointerEnter={() => onHover(t)}
              onFocus={() => onHover(t)}
            />
          ))}
        </PreviewCardGrid>
      )}
      footerItem={(t) => ({ name: t.label, text: `About ${t.label}` })}
      searchInput={{
        placeholder: 'Search…',
        ariaLabel: 'Search diagrams',
        clearAriaLabel: 'Clear',
        clearDescription: 'Clear',
      }}
      telemetry={{ openedType: 'DiagramGroup', searchedType: 'DiagramSearch' }}
      {...extra}
    />,
  );
  return onGroup;
}

const cards = () =>
  [...document.querySelectorAll('[data-items] [data-preview-card]')].map((c) =>
    c.getAttribute('aria-label'),
  );

describe('the preview gallery', () => {
  it('opens the host’s group in a gallery’s pane, its cards two across on their canvas', () => {
    show('process');
    expect(document.querySelector('[data-open]')?.getAttribute('data-open')).toBe('process');
    expect(document.querySelector('[data-gallery]')?.getAttribute('data-gallery')).toBe('true');
    expect(cards()).toEqual(['Sankey', 'Funnel']);
    expect(document.querySelector('ul')?.className).toContain('grid-cols-2');
    const plate = document.querySelector<HTMLElement>('[data-preview-card] > span');
    expect(plate?.style.backgroundColor).toBe('rgb(250, 250, 249)');
  });

  it('opens the first group when the remembered one is not offered', () => {
    show('relationships');
    expect(cards()).toEqual(['Flowchart', 'Mind Node']);
  });

  it('tells the host of a group picked on the rail', () => {
    const onGroup = show();
    fireEvent.click(screen.getByRole('button', { name: 'group Process' }));
    expect(onGroup).toHaveBeenCalledWith('process');
  });

  it('draws an armed card pressed', () => {
    show();
    const mind = screen.getByRole('button', { name: 'Mind Node' });
    expect(mind.className).toContain('ring-brand-400');
    expect(screen.getByRole('button', { name: 'Flowchart' }).className).not.toContain(
      'ring-brand-400',
    );
  });

  it('searches every group, its hits in labelled groups in the rail’s order', () => {
    show();
    fireEvent.change(screen.getByLabelText('Search diagrams'), { target: { value: 'flow' } });
    const sections = [...document.querySelectorAll('[data-result-group]')].map((s) =>
      s.getAttribute('aria-label'),
    );
    expect(sections).toEqual(['Structures', 'Process']);
    expect(cards()).toEqual(['Flowchart', 'Sankey']);
    expect(
      JSON.parse(document.querySelector('[data-matches]')!.getAttribute('data-matches')!),
    ).toEqual([
      { id: 'structures', label: 'Structures', count: 1 },
      { id: 'process', label: 'Process', count: 1 },
    ]);
  });

  it('shows a lone group’s hits without a group heading', () => {
    show('structures', vi.fn(), [GROUPS[0]!]);
    fireEvent.change(screen.getByLabelText('Search diagrams'), { target: { value: 'mind' } });
    expect(document.querySelector('[data-result-group]')).toBeNull();
    expect(cards()).toEqual(['Mind Node']);
  });

  it('names the pointed-at card in the footer, its hint otherwise', () => {
    show();
    const footer = () => document.querySelector('[data-flyout-footer]')!;
    expect(footer().textContent).toContain(DEFAULT_HINT);
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Flowchart' }));
    expect(footer().textContent).toContain('About Flowchart');
    // Out of the gallery: back to the hint.
    fireEvent.pointerLeave(footer().parentElement!);
    expect(footer().textContent).toContain(DEFAULT_HINT);
  });

  it('clears the footer when the pointed-at card leaves the view', () => {
    show();
    fireEvent.focus(screen.getByRole('button', { name: 'Flowchart' }));
    fireEvent.change(screen.getByLabelText('Search diagrams'), { target: { value: 'sankey' } });
    expect(document.querySelector('[data-flyout-footer]')!.textContent).toContain(DEFAULT_HINT);
    expect(document.querySelector('[data-things]')?.getAttribute('data-things')).toBe('diagrams');
  });

  it('greys a disabled card and shows its key otherwise', () => {
    render(
      <ul>
        <PreviewCard preview={null} paper="#fff" name="Off" blurb="" active={false} disabled />
        <PreviewCard preview={null} paper="#fff" name="On" blurb="" active={false} shortcut="M" />
      </ul>,
    );
    const [off, on] = screen.getAllByRole('button');
    expect(off!.className).toContain('cursor-not-allowed');
    expect(on!.querySelector('kbd')?.textContent).toBe('M');
    expect(off!.querySelector('kbd')).toBeNull();
  });

  it('gives a wide card the row, and draws each group plainly for the pane’s size, its hits never grouped', () => {
    show('process');
    const wide = document.querySelector('[data-items] li[data-wide]');
    expect(wide?.textContent).toContain('Sankey');
    expect(wide?.className).toContain('col-span-2');
    expect(document.querySelector('[data-items] ul')?.className).toContain('grid-flow-row-dense');
    fireEvent.change(screen.getByLabelText('Search diagrams'), { target: { value: 'f' } });
    const sizer = document.querySelector('[data-sizer="process"]')!;
    expect(sizer.querySelector('[data-result-group]')).toBeNull();
    expect(sizer.querySelector('li[data-wide]')).toBeNull();
    expect(sizer.querySelectorAll('[data-preview-card]')).toHaveLength(2);
  });
});

describe('a search kept from elsewhere', () => {
  it('opens with the words it was given', () => {
    show('structures', vi.fn(), GROUPS, { initialQuery: 'sankey' });
    expect(screen.getByLabelText<HTMLInputElement>('Search diagrams').value).toBe('sankey');
  });

  it('hands the browse the host’s word on where else the words find something', () => {
    show('structures', vi.fn(), GROUPS, {
      elsewhere: (q) => ({ hint: `${q} is elsewhere`, go: { label: 'Go', onClick: () => {} } }),
    });
    fireEvent.change(screen.getByLabelText('Search diagrams'), { target: { value: 'zzz' } });
    expect(document.querySelector('[data-elsewhere]')?.getAttribute('data-elsewhere')).toBe(
      'zzz is elsewhere',
    );
  });
});
