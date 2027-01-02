'use client';

// The people in the open person's space, down the page's left (livemanage/docs/specs/007-editor/screens.md "The sidebar").
import { IndexError, type Item } from '@liveworkspace/index-client';
import { DEFAULT_STYLE, STYLE_COLOURS, type PersonStyle } from '@livemanage/people';
import { useThisBrowserList } from '@liveworkspace/explorer';
import { lucidePanelLeftClose, lucidePanelLeftOpen, lucidePlus } from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph, SkeletonRows } from '@liveworkspace/ui';
import { SearchInput } from '@liveworkspace/workbench/components/primitives/SearchInput';
import {
  CONTENTS_FOOT_BUTTON,
  CONTENTS_FOOT_IDLE,
  CONTENTS_FOOT_ROW,
  CONTENTS_FOOT_SQUARE,
  CONTENTS_FOOT_SQUARE_REST,
} from '@liveworkspace/workbench/components/canvas/contents-foot';
import { DockedSidebar } from '@liveworkspace/workbench/components/canvas/DockedSidebar';
import { SidebarResizeHandle } from '@liveworkspace/workbench/components/canvas/SidebarResizeHandle';
import { ToolbarMenuCard } from '@liveworkspace/workbench/components/chrome/ToolbarMenuCard';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useEffect, useState, type ReactNode } from 'react';
import { itemHref, newBesideHref } from '@/lib/explorer-host';
import { useLive } from '@/lib/live/useLive';
import { listKept } from '@/lib/offline/kept';
import { Press, Quiet } from '../person/bits';
import { MoreMenu } from '../person/Banner';
import { usePersonPage } from '../person/context';
import { PersonFace } from '../person/Photo';
import { foldPeople, type PeopleSidebarShown } from './usePeopleSidebar';

const MOST = 100;
const FILTER_FROM = 9;
const NO_TEAM = 'No Team';
/** The menu box's row: its 46px and the 12px over it. */
const HEAD = 58;

const Plus = lucideGlyph(lucidePlus, 16);
const Hide = lucideGlyph(lucidePanelLeftClose, 16);
const Show = lucideGlyph(lucidePanelLeftOpen, 16);

type Look = { photo: string | null; colour: PersonStyle['colour']; team: string };
type Listed = { id: string; name: string; href: string } & Look;

/** What the index keeps of how they look and their team. One saved before it kept a part has none until it is saved again. */
const lookIn = ({ photo, colour, team }: Item['summary']): Look => ({
  photo: typeof photo === 'string' ? photo : null,
  colour: STYLE_COLOURS.find((c) => c === colour) ?? DEFAULT_STYLE.colour,
  team: typeof team === 'string' ? team : '',
});

type Group = { key: string; team: string; people: Listed[] };

/** Everyone under their team, by name, however its letters are cased. Whoever has none comes last. */
export function byTeam(people: readonly Listed[]): Group[] {
  const groups = new Map<string, Group>();
  for (const p of people) {
    const team = p.team.trim();
    const key = team.toLowerCase();
    const group = groups.get(key) ?? { key, team, people: [] };
    group.people.push(p);
    groups.set(key, group);
  }
  return [...groups.values()].toSorted(
    (a, b) => Number(!a.key) - Number(!b.key) || a.team.localeCompare(b.team),
  );
}
type Read = { space: string; people: readonly Listed[]; more: boolean } | 'loading' | 'failed';

/** `now` with every row that is as it was kept as the same object, or `was` itself when nothing in it changed. */
export function patched(was: readonly Listed[], now: readonly Listed[]): readonly Listed[] {
  const held = new Map(was.map((p) => [p.id, p]));
  const next = now.map((p) => {
    const old = held.get(p.id);
    return old && LISTED.every((key) => old[key] === p[key]) ? old : p;
  });
  return next.length === was.length && next.every((p, n) => p === was[n]) ? was : next;
}
const LISTED = ['name', 'href', 'photo', 'colour', 'team'] as const;

/** Whether the list was refused to whoever asks, rather than not answered. */
const isRefused = (error: unknown) =>
  error instanceof IndexError && (error.status === 403 || error.status === 404);

/** Everyone in the open person's own space, by name: its team, My Work, or this browser. Asked again whenever something
 *  in it changes, and when the page is returned to. Someone opened through a pass is in a space that isn't the reader's, so they are listed alone. */
function usePeopleList(teamId: string | null, stale: boolean) {
  const { person, as, offline } = usePersonPage();
  const here = useThisBrowserList('livemanage');
  const space = offline || as.shareCode || !as.who.id ? null : (teamId ?? 'personal');
  const [kept, setKept] = useState<ReadonlyMap<string, Look>>(new Map());
  useEffect(() => {
    if (!offline) return;
    let live = true;
    void listKept().then(
      (all) =>
        live &&
        setKept(
          new Map(
            all.map(({ id, person: { head } }) => [
              id,
              {
                photo: head.details.photo,
                colour: head.details.style.colour,
                team: head.details.team,
              },
            ]),
          ),
        ),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [offline, here]);
  const [read, setRead] = useState<Read>('loading');
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    const again = () => setAsked((n) => n + 1);
    window.addEventListener('focus', again);
    return () => window.removeEventListener('focus', again);
  }, []);
  useEffect(() => {
    if (!space || stale) return;
    const stop = new AbortController();
    indexClient
      .listItems({ app: 'livemanage', team: space, limit: MOST }, { signal: stop.signal })
      .then(
        (page) => {
          if (stop.signal.aborted) return;
          const people = page.items.map((i) => ({
            id: i.id,
            name: i.title,
            href: itemHref(i),
            ...lookIn(i.summary),
          }));
          const more = !!page.nextCursor;
          setRead((was) => {
            if (typeof was !== 'object' || was.space !== space) return { space, people, more };
            const next = patched(was.people, people);
            return next === was.people && more === was.more ? was : { space, people: next, more };
          });
        },
        (error: unknown) => {
          if (stop.signal.aborted) return;
          // A lost connection leaves who is already listed; losing the space doesn't.
          setRead((was) =>
            typeof was === 'object' && was.space === space && !isRefused(error) ? was : 'failed',
          );
        },
      );
    return () => stop.abort();
  }, [space, stale, asked]);
  useLive(space === null ? null : { space }, as, { read: () => setAsked((n) => n + 1) });
  // Another space's people are never shown while this one's load.
  const now = typeof read === 'object' && read.space !== space ? 'loading' : read;
  const listed: readonly Listed[] = offline
    ? here.map((i) => ({
        id: i.id,
        name: i.title,
        href: `/person/${encodeURIComponent(i.id)}`,
        ...(kept.get(i.id) ?? lookIn({})),
      }))
    : typeof now === 'object'
      ? now.people
      : [];
  // Whoever is open is always listed, by the name they have now.
  const people = [
    ...listed.filter((p) => p.id !== person.id),
    {
      id: person.id,
      name: person.name,
      href: '#',
      photo: person.details.photo,
      colour: person.details.style.colour,
      team: person.details.team,
    },
  ];
  return {
    people: people
      .map((p) => ({ ...p, name: p.name || 'Untitled' }))
      .toSorted((a, b) => a.name.localeCompare(b.name)),
    more: space !== null && typeof now === 'object' && now.more,
    state: space !== null && typeof now === 'string' ? now : null,
    retry: () => {
      setRead('loading');
      setAsked((n) => n + 1);
    },
  };
}

const ROW =
  'flex h-11 min-w-0 items-center gap-2.5 rounded-lg text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-own-ink';
const SQUARE = `${CONTENTS_FOOT_SQUARE} ${CONTENTS_FOOT_SQUARE_REST}`;

/** `logo` heads it, as the menu box heads every editor's docked sidebar. `stale` while the Explorer may be changing it. */
export function PeopleSidebar({
  logo,
  stale,
  teamId,
  shown: { roomy, open, sized, width },
}: {
  logo: ReactNode;
  stale: boolean;
  teamId: string | null;
  shown: PeopleSidebarShown;
}) {
  const { person, offline } = usePersonPage();
  const { people, more, state, retry } = usePeopleList(teamId, stale);
  const [typed, setTyped] = useState('');
  const words = open ? typed.trim().toLowerCase() : '';
  const shown = words
    ? people.filter((p) => `${p.name}\n${p.team}`.toLowerCase().includes(words))
    : people;
  const groups = byTeam(shown);
  // With no team anywhere there is nothing to tell apart.
  const headed = groups.some((g) => g.key);
  return (
    <>
      <ToolbarMenuCard inline={false} dockButton joinedWidth={width}>
        {logo}
      </ToolbarMenuCard>
      <DockedSidebar
        side="left"
        label="People"
        top={HEAD}
        width={width}
        scale={1}
        joined
        // The page stands beside it, not behind: square to the top.
        style={{ borderTop: 0, borderTopRightRadius: 0 }}
        data={{ 'data-people-sidebar': open ? 'open' : 'rail' }}
        handle={
          open ? (
            <SidebarResizeHandle
              label="Resize People"
              width={sized.width}
              scale={1}
              onResize={sized.set}
              onCommit={sized.commit}
              onReset={sized.reset}
              onCancel={sized.cancel}
            />
          ) : null
        }
      >
        {open && people.length >= FILTER_FROM ? (
          <div className="flex px-3 pt-3">
            <SearchInput
              size="row"
              value={typed}
              onChange={setTyped}
              placeholder="Find a person or team"
              ariaLabel="Find a person or team"
              clearAriaLabel="Clear search"
              clearDescription="Lists everyone again."
            />
          </div>
        ) : null}
        <nav aria-label="People" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {groups.map((group, n) => (
            <div
              key={group.key}
              className={n === 0 ? '' : open ? 'mt-3' : 'mt-2 border-t border-edge pt-2'}
            >
              {open && headed ? (
                <h2 className="truncate px-2 pt-1 pb-1.5 text-xs font-semibold text-muted">
                  {group.team || NO_TEAM}
                </h2>
              ) : null}
              <ul
                aria-label={headed ? group.team || NO_TEAM : undefined}
                className="flex flex-col gap-0.5"
              >
                {group.people.map((p) => {
                  const on = p.id === person.id;
                  const link = (
                    <a
                      href={p.href}
                      aria-current={on ? 'page' : undefined}
                      aria-label={open ? undefined : p.name}
                      onClick={(e) => {
                        if (on) e.preventDefault();
                      }}
                      className={`${ROW} ${open ? 'px-2' : 'w-11 justify-center'} ${on ? 'flex-1 font-semibold text-own-ink' : 'font-medium text-body hover:bg-inner hover:text-ink'}`}
                    >
                      <PersonFace
                        id={p.id}
                        name={p.name}
                        colour={p.colour}
                        photo={p.photo}
                        size={28}
                        ring={0}
                      />
                      {open ? <span className="truncate">{p.name}</span> : null}
                    </a>
                  );
                  return (
                    <li
                      key={p.id}
                      className={
                        on
                          ? `flex rounded-lg bg-own-tint ${open ? 'items-center' : 'flex-col'}`
                          : ''
                      }
                    >
                      {open ? link : <HoverCard title={p.name}>{link}</HoverCard>}
                      {on ? <MoreMenu /> : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {!open ? null : state === 'loading' ? (
            <SkeletonRows label="Loading people" className="p-2" />
          ) : state === 'failed' ? (
            <div className="flex flex-col items-start px-2 py-3">
              <Quiet>The others didn’t load.</Quiet>
              <Press look="text" onClick={retry}>
                Try Again
              </Press>
            </div>
          ) : words && shown.length === 0 ? (
            <Quiet className="px-2 py-3">No one by that name or in that team.</Quiet>
          ) : more ? (
            <a href={explorerHref('')} className={`${ROW} px-2 font-medium text-own-ink`}>
              See Everyone in the Explorer
            </a>
          ) : null}
        </nav>
        <div className={`${CONTENTS_FOOT_ROW} ${open ? '' : 'flex-col px-0!'}`}>
          <a
            href={newBesideHref(teamId, offline)}
            aria-label="New Person"
            className={
              open
                ? `${CONTENTS_FOOT_BUTTON} ${CONTENTS_FOOT_IDLE} h-[38px] min-w-0 flex-1 px-2.5`
                : SQUARE
            }
          >
            <Plus aria-hidden className="shrink-0" />
            {open ? <span className="truncate">New Person</span> : null}
          </a>
          {roomy ? (
            <HoverCard
              title={open ? 'Hide People' : 'Show People'}
              description={open ? 'Folds the list to their portraits.' : 'Lists everyone by name.'}
            >
              <button
                type="button"
                aria-label={open ? 'Hide People' : 'Show People'}
                aria-expanded={open}
                onClick={() => foldPeople(open)}
                className={SQUARE}
              >
                {open ? <Hide aria-hidden /> : <Show aria-hidden />}
              </button>
            </HoverCard>
          ) : null}
        </div>
      </DockedSidebar>
    </>
  );
}
