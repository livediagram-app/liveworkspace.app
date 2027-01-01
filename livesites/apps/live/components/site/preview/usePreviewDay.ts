'use client';
// The day the Preview shows (docs/specs/040-publishing/timed-changes.md "What people see"): the site's timed changes,
// read once as it opens, what is up on the day chosen, and the published copy for As It's Live, read when it is first
// asked for. A site with none has no date to choose, and nothing but the status is read.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { layParts, type Site, type TimedPart } from '@livesites/design/site';
import type { ConnectedContent } from '@liveworkspace/connected-content';
import type { TimedChange, TimedPartView } from '@livesites/api-schema/publish';
import { loadPublishStatus } from '@/components/publish/publish-client';
import { loadPublishedCopy } from '@/components/timed/timed-client';
import { upAt } from '@/components/timed/timed-words';
import { useEditorContext } from '@/app/site/[id]/EditorContext';

export type PreviewOf = 'live' | 'edits';
type Copy = { site: Site; connected: Record<string, ConnectedContent> };

/** A part as the card's wire shape names it, as the layer lays it. */
export const partOfView = (p: TimedPartView): TimedPart | null =>
  p.kind === 'notice'
    ? p.notice
      ? { kind: 'notice', notice: p.notice }
      : null
    : {
        kind: 'part',
        target: { sectionId: p.sectionId ?? '', nodeId: p.nodeId ?? '', field: p.kind },
        now: p.now ?? null,
      };

/** The moment asked for in the address (`?at=`), or now. */
export function momentAsked(search: string, now: number): number {
  const at = Number(new URLSearchParams(search).get('at'));
  return Number.isFinite(at) && at > 0 ? at : now;
}

export function usePreviewDay(site: Site | null) {
  const { siteId, selfParticipant, sessionShareCode } = useEditorContext();
  const ownerId = selfParticipant?.id ?? null;
  const [timed, setTimed] = useState<readonly TimedChange[]>([]);
  const [moment, setMoment] = useState(() => momentAsked(window.location.search, Date.now()));
  const [of, setOf] = useState<PreviewOf>('edits');
  const [copy, setCopy] = useState<Copy | 'none' | null>(null);
  const who = useMemo(
    () => (ownerId ? { ownerId, shareCode: sessionShareCode ?? null } : null),
    [ownerId, sessionShareCode],
  );
  useEffect(() => {
    if (!siteId || !who || who.ownerId === 'self') return;
    let left = false;
    // Someone who may not read it previews the draft alone.
    loadPublishStatus(who, siteId).then(
      (s) => !left && setTimed(s.timed ?? []),
      () => {},
    );
    return () => {
      left = true;
    };
  }, [siteId, who]);
  const show = useCallback(
    (next: PreviewOf) => {
      setOf(next);
      if (next !== 'live' || copy || !siteId || !who) return;
      loadPublishedCopy(who, siteId).then(
        (c) => setCopy({ site: c.site as Site, connected: c.connected as Copy['connected'] }),
        () => setCopy('none'),
      );
    },
    [copy, siteId, who],
  );
  const up = useMemo(() => upAt(timed, moment), [timed, moment]);
  const base = of === 'live' && copy && copy !== 'none' ? copy : null;
  const drawn = useMemo(() => {
    const from = base?.site ?? site;
    if (!from) return null;
    const parts = up.flatMap((c) =>
      c.parts.filter((p) => !p.mine && !p.gone).flatMap((p) => partOfView(p) ?? []),
    );
    const over = layParts(from, parts);
    return {
      site: over.site,
      notice: over.notice,
      connected: base?.connected ?? null,
      marks: {
        nodes: parts.flatMap((p) =>
          p.kind === 'part' && p.target.nodeId ? [p.target.nodeId] : [],
        ),
        notice: over.notice !== null,
      },
    };
  }, [base, site, up]);
  return {
    /** Something to choose a day for. */
    on: timed.length > 0,
    timed,
    moment,
    setMoment,
    up,
    of,
    show,
    /** As It's Live, for a site with no published copy. */
    missing: of === 'live' && copy === 'none',
    drawn,
  };
}
