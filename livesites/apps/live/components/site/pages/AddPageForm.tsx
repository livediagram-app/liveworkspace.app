'use client';
// Add Page's fields (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the page's Title, and its Address,
// which follows the title (inside the page it is added to, for Add Page Inside) until it is typed into, and is checked
// as it is typed with the reason when it cannot be used. Enter adds it, Escape cancels. Where the host offers it and AI
// can be reached, Build with AI (docs/specs/030-site/site-ai.md "Build with AI's page"): a switch row, off until turned
// on, its last choice remembered in this browser. On a phone (`phone`) Add Page is the drawer's full-width foot.
import { isComposingKey } from '@liveworkspace/ui';
import { lucideSparkles } from '@liveworkspace/icons/lucide';
import { useId, useState } from 'react';
import { Button, SwitchRow, lucideGlyph } from '@livesites/ui';
import {
  ROUTE_PROBLEM_TEXT,
  SITE_LIMITS,
  checkRoute,
  childRouteBase,
  slugify,
  suggestRoute,
  tidyRoute,
  type Site,
} from '@livesites/design/site';
import { useDescribeSender } from '../library/describe-client';
import { INSIDE_BOX, INSIDE_INPUT, InsideLabel } from '../design/fields';
import { FIELD_NOTE } from './PageSettingsForm';
import { readBuildWithAi, writeBuildWithAi } from './page-build';

const Sparkles = lucideGlyph(lucideSparkles, 14);

/** A page to add; `build` when Build with AI was on. */
export type NewPage = { title: string; route: string; build?: true };

export function AddPageForm({
  site,
  parentId,
  onDone,
  className = 'space-y-2',
  buildable = false,
  buildGate,
  initialTitle = '',
  phone = false,
}: {
  site: Site;
  parentId: string | null;
  onDone: (page: NewPage | null) => void;
  className?: string;
  /** Offers Build with AI (the Pages sidebar's, the rail's and the phone's Add Page; a link's keeps two fields). */
  buildable?: boolean;
  /** A guest's Build with AI: the switch stays off and asks them to sign in (site-ai.md "A guest"). The host draws
   *  the Sign In screen, so a press on it never closes Add Page. */
  buildGate?: { guest: boolean; ask: (title: string) => boolean };
  /** The words typed before a guest's Sign In screen took Add Page's place. */
  initialTitle?: string;
  /** In a phone's drawer: Add Page full width at its foot, the drawer's own swipe and scrim its cancel. */
  phone?: boolean;
}) {
  const [title, setTitle] = useState(initialTitle);
  // Drawn only where describing with AI is (an Editor with a site open), as the wand is.
  const canBuild = !!useDescribeSender('page') && buildable;
  const [stored, setBuild] = useState(readBuildWithAi);
  // A guest's switch stays off, and turning it on opens the Sign In screen.
  const build = stored && !buildGate?.guest;
  // Null while the address follows the title.
  const [typed, setTyped] = useState<string | null>(null);
  const ids = useId();
  const parent = parentId ? site.pages.find((p) => p.id === parentId) : null;
  const suggested = !title.trim()
    ? ''
    : parent
      ? `${childRouteBase(site.pages, parent.id)}/${slugify(title) || 'page'}`
      : suggestRoute(title, site.pages);
  const route = typed ?? suggested;
  const tidy = tidyRoute(route);
  const problem = typed !== null && route ? checkRoute(tidy, site.pages) : null;
  const ready = !!title.trim() && !!route && !problem;
  const cancelKey = (e: React.KeyboardEvent) =>
    !isComposingKey(e) && e.key === 'Escape' && onDone(null);
  return (
    <form
      data-add-page=""
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const page = { title: title.trim(), route: typed === null ? suggested : tidy };
        onDone(canBuild && build ? { ...page, build: true } : page);
      }}
    >
      {parent ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Inside{' '}
          <span className="font-medium text-slate-700 dark:text-slate-200">{parent.title}</span>
        </p>
      ) : null}
      {/* Each field's label inside it, as the Design panel's are (site-editor.md "Right panel"). */}
      <div className={`${INSIDE_BOX} h-8`}>
        <InsideLabel htmlFor={`${ids}-title`}>Title</InsideLabel>
        <input
          id={`${ids}-title`}
          autoFocus
          className={`${INSIDE_INPUT} h-full`}
          placeholder="Like Menu or Contact"
          value={title}
          maxLength={SITE_LIMITS.titleLength}
          onChange={(e) => setTitle(e.currentTarget.value)}
          onKeyDown={cancelKey}
        />
      </div>
      <div>
        <div
          className={`${INSIDE_BOX} h-8 ${problem ? 'border-rose-400 dark:border-rose-400/70' : ''}`}
        >
          <InsideLabel htmlFor={`${ids}-route`}>Address</InsideLabel>
          <input
            id={`${ids}-route`}
            className={`${INSIDE_INPUT} h-full font-mono`}
            placeholder="/menu"
            value={route}
            aria-invalid={!!problem}
            aria-describedby={`${ids}-route-note`}
            maxLength={SITE_LIMITS.routeLength}
            onChange={(e) => setTyped(e.currentTarget.value)}
            onKeyDown={cancelKey}
          />
        </div>
        <span
          id={`${ids}-route-note`}
          role={problem ? 'alert' : undefined}
          className={FIELD_NOTE(!!problem)}
        >
          {problem
            ? ROUTE_PROBLEM_TEXT[problem]
            : typed === null
              ? 'Follows the title until you change it.'
              : 'Lowercase words joined by hyphens.'}
        </span>
      </div>
      {canBuild ? (
        <SwitchRow
          checked={build}
          data-build-with-ai=""
          aria-describedby={`${ids}-build-note`}
          onChange={(on) => {
            if (on && buildGate?.ask(title)) return;
            setBuild(on);
            writeBuildWithAi(on);
          }}
          className="min-h-9 py-1 text-[13px] font-medium text-slate-700 dark:text-slate-200"
        >
          <span className="flex items-center gap-2">
            <span aria-hidden className="text-brand-700 dark:text-brand-300">
              <Sparkles />
            </span>
            Build with AI
          </span>
          <span
            id={`${ids}-build-note`}
            className="mt-0.5 block text-xs font-normal text-slate-500 dark:text-slate-400"
          >
            Writes its sections from your other pages.
          </span>
        </SwitchRow>
      ) : null}
      {phone ? (
        <div className="pt-2">
          <Button type="submit" disabled={!ready} className="min-h-11 w-full">
            Add Page
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="ghost" size="xs" type="button" onClick={() => onDone(null)}>
            Cancel
          </Button>
          <Button size="xs" type="submit" disabled={!ready}>
            Add Page
          </Button>
        </div>
      )}
    </form>
  );
}
