'use client';

// A space's Images and Shapes, under its Assets tab on the Explorer page (one-explorer.md "A space's tabs"): My Work's or
// one team's, each under the Assets switch, drawn from the host's source. A team the person is not in shows the team's not-found card. A host without one (an app with no gallery) says so rather than showing an empty page. Over
// the Gallery's grid, a toolbar: Find an image (by name) and the Show chips, All, Unused and one per app whose items
// place an image (Work Tracker 1491), each with its count, over the same state the grid draws.

import { useMemo, useState } from 'react';
import { EmptyState, HoverCard } from '@liveworkspace/ui';
import { ImageIcon, ShapesIcon } from '../ui/library-icons';
import { useExplorer } from '../explorer/context';
import { PaneHeader } from '../explorer/PaneHeader';
import { AppMark } from '../explorer/badges';
import { FilterChip, FilterChipRow } from '../explorer/FilterChips';
import { FindField } from '../ui/FindField';
import { siteOf } from '../words';
import { useSpacePage } from './space-page';
import { useLibraryHost } from './context';
import { galleryImageSelector, useRingArrived } from '../explorer/space-dash/ring-arrived';

import { SpaceLibraryItems } from './SpaceLibraryItems';
import { TeamNotFound } from '../explorer/TeamPane';
import { GalleryContent, useGallery } from './GalleryPane';
import { galleryCounts, type GalleryFilter } from './gallery-filter';
import { ShapeLibrariesPane } from './ShapeLibrariesPane';
import { HelpButton } from '../explorer/HomeHero';
import { ImportToolbar } from './ImportToolbar';

export function GalleryView({
  team = null,
  at = null,
}: {
  team?: string | null;
  /** The picture it opens at (a press on a space's Dashboard): its tile scrolled to and ringed. */
  at?: string | null;
}) {
  const page = useSpacePage(team);
  if (!page.member) return <TeamNotFound />;
  // Keyed by space: each space's page starts afresh, its own filter and its own read.
  return <SpaceGallery key={team ?? 'personal'} page={page} team={team} at={at} />;
}

function SpaceGallery({
  page,
  team,
  at,
}: {
  page: ReturnType<typeof useSpacePage>;
  team: string | null;
  at: string | null;
}) {
  const { kind, app } = useExplorer();
  const { gallery } = page.hosts;
  // The space's Dashboard may have read the same list a moment ago (./gallery-cache).
  const owner = useLibraryHost();
  const cache = useMemo(() => ({ owner, space: team ?? '' }), [owner, team]);
  const state = useGallery(gallery, cache);
  useRingArrived(state.loaded.status === 'ready' && at ? galleryImageSelector(at) : null);
  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [query, setQuery] = useState('');
  const { loaded } = state;
  const images = loaded.status === 'ready' ? loaded.images.length : 0;
  // Counted once per read or delete, never per keystroke or chip.
  const counts = useMemo(
    () =>
      gallery?.usage && loaded.status === 'ready' && loaded.images.length > 0
        ? galleryCounts(loaded.images, loaded.usage, app)
        : null,
    [gallery, loaded, app],
  );
  return (
    <div data-explorer-view="gallery">
      {/* One row: Find and the Show chips on the left, Help on the right (or up in the tab bar on a wide screen), never
          a row of Help alone above them (owner, 2026-12-13). */}
      <PaneHeader
        actions={gallery?.helpHref ? <HelpButton href={gallery.helpHref} /> : null}
        chips={
          gallery && images > 0 ? (
            <div
              data-gallery-toolbar=""
              className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3"
            >
              <FindField
                label="Find an image"
                value={query}
                onChange={setQuery}
                className="sm:w-64 sm:shrink-0"
              />
              {counts ? (
                <GalleryChips value={filter} onChange={setFilter} total={images} counts={counts} />
              ) : null}
            </div>
          ) : undefined
        }
      />
      {gallery ? (
        <GalleryContent
          host={gallery}
          gallery={state}
          kindMany={{ one: kind.lowerOne, many: kind.lowerMany }}
          filter={filter}
          query={query}
          app={app}
          onShowAll={() => setFilter('all')}
          onClearQuery={() => setQuery('')}
        />
      ) : (
        <EmptyState
          icon={<ImageIcon size={28} />}
          title="No image gallery here"
          description={`${kind.many} keep no images of their own.`}
        />
      )}
    </div>
  );
}

// The Gallery's Show chips: All, Unused (the images nothing places, usually safe to delete) and one per app whose
// items place any, with its logo. Pressing the chip that is on goes back to All.
function GalleryChips({
  value,
  onChange,
  total,
  counts,
}: {
  value: GalleryFilter;
  onChange: (next: GalleryFilter) => void;
  total: number;
  counts: ReturnType<typeof galleryCounts>;
}) {
  const pick = (next: GalleryFilter) => onChange(value === next ? 'all' : next);
  return (
    <FilterChipRow label="Show" size={counts.apps.length + 2} data-gallery-chips="">
      <FilterChip on={value === 'all'} onClick={() => onChange('all')} label="All" count={total} />
      <HoverCard
        title="Unused"
        description={
          counts.unused === 0
            ? 'Nothing to clear: every image is placed somewhere.'
            : `${counts.unused} ${counts.unused === 1 ? 'image' : 'images'} nothing places, usually safe to delete.`
        }
      >
        <FilterChip
          on={value === 'unused'}
          onClick={() => pick('unused')}
          label="Unused"
          count={counts.unused}
          data-gallery-chip="unused"
        />
      </HoverCard>
      {counts.apps.map(({ app, count }) => (
        <HoverCard
          key={app}
          title={`Used in ${siteOf(app).name}`}
          description={`The images ${siteOf(app).name} items place, the Trash’s too.`}
        >
          <FilterChip
            on={value === app}
            onClick={() => pick(app)}
            logo={<AppMark app={app} size={16} />}
            label={siteOf(app).name}
            count={count}
            data-gallery-chip={app}
          />
        </HoverCard>
      ))}
    </FilterChipRow>
  );
}

const ROOT = { folderId: null, teamId: null };

export function ShapeLibrariesView({ team = null }: { team?: string | null }) {
  const { kind, teams } = useExplorer();
  const page = useSpacePage(team);
  // How many each section holds, once read (null until then).
  const [saved, setSaved] = useState<number | null>(null);
  const [imported, setImported] = useState<number | null>(null);
  if (!page.member) return <TeamNotFound />;
  const { shapeLibraries, library } = page.hosts;
  const space = team === null ? null : (teams.find((t) => t.id === team) ?? null);
  const items = library ? (
    <SpaceLibraryItems key={team ?? 'personal'} host={library} team={space} />
  ) : null;
  // A team's page: its Library items alone (libraries.md "In the Explorer").
  if (team !== null)
    return (
      <div data-explorer-view="shape-libraries" data-space={team}>
        <PaneHeader />
        {items ?? (
          <EmptyState
            icon={<ShapesIcon size={28} />}
            title="No shape libraries here"
            description={`${kind.many} keep no shape libraries.`}
          />
        )}
      </div>
    );
  // My Work's: its Personal Library items, then the shape libraries imported from draw.io. Each section and its title
  // shows only once it holds something; both empty, one empty state says how to fill either (progressive disclosure).
  const both = items !== null && shapeLibraries !== undefined && shapeLibraries !== null;
  const savedShown = items !== null && (!both || (saved ?? 1) > 0);
  const importedShown = Boolean(shapeLibraries) && (!both || (imported ?? 1) > 0);
  const titled = both && (saved ?? 0) > 0 && (imported ?? 0) > 0;
  const nothing = both && saved === 0 && imported === 0;
  return (
    <div data-explorer-view="shape-libraries" data-space="personal">
      <PaneHeader
        actions={
          <>
            {shapeLibraries ? <ImportToolbar placement={ROOT} what="libraries" /> : null}
            {shapeLibraries?.helpHref ? <HelpButton href={shapeLibraries.helpHref} /> : null}
          </>
        }
      />
      {nothing ? (
        <EmptyState
          icon={<ShapesIcon size={28} />}
          title="No shapes yet"
          description="Select shapes in an editor and choose Save to Library, or import a draw.io library: they all collect here."
        >
          <ImportToolbar placement={ROOT} what="libraries" />
        </EmptyState>
      ) : null}
      {items ? (
        <section
          aria-labelledby={titled ? 'space-library-saved' : undefined}
          className={savedShown && !nothing ? (importedShown ? 'mb-8' : '') : 'hidden'}
        >
          {titled ? (
            <h2
              id="space-library-saved"
              className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              Saved to Your Library
            </h2>
          ) : null}
          <SpaceLibraryItems
            key="personal"
            host={library!}
            team={null}
            onCount={setSaved}
            quietEmpty={both}
          />
        </section>
      ) : null}
      {shapeLibraries ? (
        <section
          aria-labelledby={titled ? 'space-library-imported' : undefined}
          className={importedShown && !nothing ? '' : 'hidden'}
        >
          {titled ? (
            <h2
              id="space-library-imported"
              className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              Imported Shape Libraries
            </h2>
          ) : null}
          <ShapeLibrariesPane
            host={shapeLibraries}
            emptyAction={<ImportToolbar placement={ROOT} what="libraries" />}
            onCount={setImported}
            quietEmpty={both}
          />
        </section>
      ) : items ? null : (
        <EmptyState
          icon={<ShapesIcon size={28} />}
          title="No shape libraries here"
          description={`${kind.many} keep no shape libraries.`}
        />
      )}
    </div>
  );
}
