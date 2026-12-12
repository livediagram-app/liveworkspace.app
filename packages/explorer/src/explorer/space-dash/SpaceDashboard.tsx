'use client';

// A space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard", Work Tracker 1673,
// design A "Bento overview"): the first tab of My Work and of every team, and the one the space opens on. The stats
// row, a Free space's Upgrade to Pro (ProCard, Work Tracker 1757), then the widgets as cards: Recently Changed over Shared by Link, Most Used Images over Image Storage, a team's
// People over the Trash (My Work's Trash over Activity), and a team's Activity (Work Tracker 1687, design option 2).
// Every part leads to the tab that holds its detail. One bounded index read (useSpaceDash), the Gallery's read shared
// with the Assets tab, the team's members from its page's own read (DashTeamContext), and the subscription the page
// already holds: no request of a widget's own. From its own chunk (lazy-panes.ts SpaceDashboard).

import { useMemo } from 'react';
import { TRASH_DAYS_MAX } from '@liveworkspace/api-schema/trash';
import { useTrashCount } from '../../data/trash-count';
import { Callout } from '@liveworkspace/ui/callout';
import { proOn, useSubscription } from '@liveworkspace/subscription-ui';
import { useNamedEditors } from '../../data/names';
import { useSpaceHosts } from '../../library/context';
import { memberName } from '../../teams/rules';
import { useClock } from '../../time';
import { withLens, type ExplorerView } from '../../views';
import { useExplorer } from '../context';
import { filesViewOf, trashViewOf } from '../space-tabs/space';
import { ActivityCard, type ActivityFace } from './ActivityCard';
import { ChangedCard } from './ChangedCard';
import {
  STACK_FIRST,
  STACK_SECOND,
  STACK_THIRD,
  WIDGET_COLUMN,
  WIDGET_FULL,
  WIDGETS_GRID,
} from './DashCard';
import { ImagesCard, StorageCard } from './ImagesCard';
import { LinksCard } from './LinksCard';
import { PeopleCard } from './PeopleCard';
import { ProCard } from './ProCard';
import { StatsRow, type Stat } from './StatsRow';
import { TrashCard } from './TrashCard';
import { useDashTeam } from './team-context';
import { countWords, editorName, peopleRows, trashLine, type Doing } from './dash-model';
import { useDashGallery, useSpaceDash } from './useSpaceDash';

export function SpaceDashboard({ team }: { team: string | null }) {
  const { viewerId, onCreate, client } = useExplorer();
  const dashTeam = useDashTeam();
  const { dash, error, retry } = useSpaceDash(team);
  const gallery = useDashGallery(team);
  const { gallery: galleryHost } = useSpaceHosts(team);
  const now = useClock();
  const loading = dash === null && !error;
  // The read failed with nothing kept to show: its cards say so, and its stats are left out rather than guessed.
  const failed = dash === null && Boolean(error);

  // Who did what, by name: the team's members first (their page read them), else the people store's (useNamedEditors).
  const members = useMemo(() => {
    const names = new Map<string, string>();
    for (const m of dashTeam?.details.members ?? [])
      if (m.userId) names.set(m.userId, memberName(m, m.userId === viewerId));
    return names;
  }, [dashTeam, viewerId]);
  const recentNamed = useNamedEditors(dash?.recent ?? NONE_RECENT);
  const activityNamed = useNamedEditors(dash?.activity ?? NONE_ACTIVITY);
  const recent = useMemo(
    () => recentNamed.map((r) => ({ ...r, who: editorName(r.editor, viewerId, members) })),
    [recentNamed, viewerId, members],
  );
  // Each event's face as the People card and the team's header draw that person: their own name (never "You") and
  // their colour, so one person wears one disc across the page.
  const faces = useMemo(() => {
    const byUser = new Map<string, ActivityFace>();
    for (const m of dashTeam?.details.members ?? [])
      if (m.userId)
        byUser.set(m.userId, {
          name: memberName(m, false),
          email: m.email,
          color: m.color ?? null,
          picture: m.picture ?? null,
        });
    return byUser;
  }, [dashTeam]);
  const activity = useMemo(
    () =>
      activityNamed.map((a) => {
        const who = editorName(a.editor, viewerId, members);
        const member = a.editor?.id ? faces.get(a.editor.id) : undefined;
        const face: ActivityFace | null =
          a.editor && !a.editor.agent
            ? (member ??
              (a.editor.name
                ? { name: a.editor.name, email: null, color: null, picture: null }
                : null))
            : null;
        return { ...a, who, face };
      }),
    [activityNamed, viewerId, members, faces],
  );

  // A team's people and what each is doing, from the same read's edits and events.
  const people = useMemo(() => {
    if (!dashTeam || !team) return null;
    const doings: Doing[] = [
      ...(dash?.recent ?? []).map((r) => ({
        at: r.editedAt,
        editorId: r.editor?.agent ? null : (r.editor?.id ?? null),
        title: r.item.title,
      })),
      ...(dash?.activity ?? []).map((a) => ({
        at: a.at,
        editorId: a.editor?.agent ? null : (a.editor?.id ?? null),
        title: a.item.title,
      })),
    ];
    return peopleRows(dashTeam.details.members, doings, now);
  }, [dashTeam, team, dash, now]);
  const isSelf = (row: { member: { id: string; userId: string | null } }) =>
    row.member.id === dashTeam?.details.team.myMemberId ||
    (row.member.userId !== null && row.member.userId === viewerId);

  // The space's tabs each part leads to.
  const space = { team };
  const files = filesViewOf(space);
  const images: ExplorerView = team ? { kind: 'gallery', team } : { kind: 'gallery' };
  const usageSummary = useSpaceUsage(team);
  const usage: ExplorerView | null = usageSummary
    ? team
      ? { kind: 'team', id: team, tab: 'usage' }
      : { kind: 'usage' }
    : null;
  const audit: ExplorerView | null =
    team && dashTeam?.admin ? { kind: 'team', id: team, tab: 'audit' } : null;
  const limit = usageSummary?.limits.imageStorageBytes ?? null;
  // How long this space's Trash keeps what is deleted now: its owner's tier's with Pro on, else the longest.
  const keepDays = usageSummary?.limits.trashDays ?? TRASH_DAYS_MAX;
  const trashTo = trashViewOf(space);
  // The Trash's count: the read's, moved at once by a Trash or Restore made on this page (data/trash-count.ts).
  const trashCount = useTrashCount(client, team ?? '');
  const trash = dash?.trash ?? null;
  // Cheap, and drawn once per answer: worked out each render.
  const stats: Stat[] = [
    {
      id: 'files',
      label: 'Files',
      value: dash ? countWords(dash.items) : null,
      line:
        dash && dash.added.count > 0
          ? `+${countWords(dash.added)} this week`
          : dash
            ? 'None new this week'
            : null,
      good: Boolean(dash && dash.added.count > 0),
      to: files,
    },
    {
      id: 'changed',
      label: 'Changed This Week',
      value: dash ? countWords(dash.changed) : null,
      line: dash ? (dash.today.count > 0 ? `${countWords(dash.today)} today` : 'None today') : null,
      to: withLens(files, 'edited:7d'),
    },
  ];
  if (people && team) {
    const editing = people.filter((p) => p.editing).length;
    const invited = (dashTeam?.details.members ?? []).filter(
      (m) => m.status === 'invited' && !m.expired,
    ).length;
    stats.push({
      id: 'people',
      label: 'People',
      value: people.length.toLocaleString(),
      line: editing > 0 ? `${editing} editing now` : invited > 0 ? `${invited} invited` : null,
      good: editing > 0,
      to: { kind: 'team', id: team, tab: 'people' },
    });
  }
  // Left out against an index older than the Trash card, as any number that can't be known is.
  if (!dash || trash) {
    const line = trash && now ? trashLine(trash, trashCount, now, keepDays) : null;
    stats.push({
      id: 'trash',
      label: 'Trash',
      value:
        trash && now
          ? trashCount !== null && trashCount !== trash.count.count
            ? trashCount.toLocaleString()
            : countWords(trash.count)
          : null,
      line: line?.words ?? null,
      soon: line?.soon,
      // A plain stat while the Trash holds nothing: its Trash tab is hidden then, so there is nowhere to go.
      to: trash && (trashCount ?? trash.count.count) === 0 ? undefined : trashTo,
    });
  }

  const create = onCreate ? () => onCreate({ folderId: null, teamId: team }) : undefined;
  const showImages = gallery.status !== 'none';
  // Left out against an index older than them (no field in its answer).
  const showLinks = !dash || Boolean(dash.links);
  const showTrash = !dash || Boolean(trash);
  return (
    <div className="@container" data-space-dash={team ?? 'personal'}>
      <div className="flex flex-col gap-4">
        {error ? (
          <Callout tone="error" size="md" action={{ label: 'Try Again', onSelect: retry }}>
            Couldn’t load this dashboard.
          </Callout>
        ) : null}
        <StatsRow stats={failed ? stats.filter((s) => s.value !== null) : stats} />
        {/* A Free space's Upgrade to Pro, the widgets' width (Work Tracker 1757): nothing on Pro, with Pro off, or
            while the plan loads. */}
        <ProCard
          team={team}
          organisationId={dashTeam?.details.team.organisationId ?? null}
          now={now}
        />
        <div className={WIDGETS_GRID}>
          <div className={WIDGET_COLUMN}>
            <ChangedCard
              rows={recent}
              loading={loading}
              failed={failed}
              files={files}
              onCreate={create}
              className={STACK_FIRST}
            />
            {/* On a phone the Trash comes between it and Shared by Link (the design's stack). */}
            {showLinks ? (
              <LinksCard
                links={dash?.links ?? null}
                loading={loading}
                failed={failed}
                mine={!team}
                now={now || null}
                className={STACK_THIRD}
              />
            ) : null}
          </div>
          {showImages ? (
            <div className={WIDGET_COLUMN}>
              <ImagesCard gallery={gallery} host={galleryHost} team={team} assets={images} />
              <StorageCard
                gallery={gallery}
                limit={limit}
                to={usage ?? images}
                toLabel={usage ? 'Usage' : 'Assets'}
              />
            </div>
          ) : null}
          <div className={WIDGET_COLUMN}>
            {people && team ? (
              <PeopleCard
                teamId={team}
                rows={people}
                loading={false}
                now={now || null}
                isSelf={isSelf}
              />
            ) : null}
            {showTrash ? (
              <TrashCard
                trash={trash}
                count={trashCount}
                loading={loading}
                failed={failed}
                now={now || null}
                days={keepDays}
                to={trashTo}
                className={STACK_SECOND}
              />
            ) : null}
            {/* My Work's Activity sits under its Trash, in the third column (it has no People). */}
            {people && team ? null : (
              <ActivityCard
                rows={activity}
                loading={loading}
                failed={failed}
                now={now || null}
                audit={audit}
              />
            )}
          </div>
          {people && team ? (
            <ActivityCard
              rows={activity}
              loading={loading}
              failed={failed}
              now={now || null}
              audit={audit}
              // A team's Activity spans every column.
              className={WIDGET_FULL}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

const NONE_RECENT: never[] = [];
const NONE_ACTIVITY: never[] = [];

/** The space's usage summary while the subscription service has it (Pro on, answered): null otherwise. It reads the
 *  subscription the page already holds. */
function useSpaceUsage(team: string | null) {
  const load = useSubscription();
  if (!proOn() || load.status !== 'ready') return null;
  return team ? (load.me.teams.find((t) => t.teamId === team) ?? null) : load.me.personal;
}
