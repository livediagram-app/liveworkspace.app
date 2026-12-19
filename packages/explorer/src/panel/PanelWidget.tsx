'use client';

// One widget of the editors' panel (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a mini
// dashboard"), by its layout id: the dashboards' own card for it, never a look-alike. This Item's and Recent from
// space-dash/ItemCards.tsx; Waiting on Me and Due Soon as a space's Dashboard draws them, their headings leading to the
// Inbox; Live Now as Home's, over the every-space Dashboard read; any other kind as Home and the space dashboards draw an
// added widget (home/AddedWidget.tsx). Each card's code is a chunk of its own, fetched only when one is shown.

import { lazy, Suspense, useMemo, type ReactNode } from 'react';
import { useExplorer } from '../explorer/context';
import { DashCard } from '../explorer/space-dash/DashCard';
import { CardLink } from '../explorer/space-dash/DashLink';
import { RowsSkeleton } from '../explorer/space-dash/DashSkeleton';
import { useSpaceDash } from '../explorer/space-dash/useSpaceDash';
import type { PanelWidgetId } from './panel-layout';

const items = () => import('../explorer/space-dash/ItemCards');
const more = () => import('../explorer/space-dash/MoreCards');
const CommentsHereCard = lazy(() => items().then((m) => ({ default: m.CommentsHereCard })));
const HereNowCard = lazy(() => items().then((m) => ({ default: m.HereNowCard })));
const RecentCard = lazy(() => items().then((m) => ({ default: m.RecentCard })));
const WaitingCard = lazy(() => more().then((m) => ({ default: m.WaitingCard })));
const DueSoonCard = lazy(() => more().then((m) => ({ default: m.DueSoonCard })));
const LiveNowWidget = lazy(() =>
  import('../explorer/home/LiveNowWidget').then((m) => ({ default: m.LiveNowWidget })),
);
const AddedWidget = lazy(() => import('../explorer/home/AddedWidget'));

/** Every space at once, as Home's widgets read them. */
const EVERY_SPACE = { all: true } as const;
const INBOX = { kind: 'inbox' } as const;

/** What stands in a widget's place while its code lands: its card, its rows' shapes. */
export function PanelWidgetSkeleton({ id, title }: { id: string; title: string }) {
  return (
    <DashCard id={id} title={title} busy>
      <RowsSkeleton rows={3} />
    </DashCard>
  );
}

export default function PanelWidget({
  id,
  name,
  currentId,
  onChange,
  onRemove,
}: {
  id: PanelWidgetId;
  /** Its name, for its loading look. */
  name: string;
  /** The item open in the editor: This Item's widgets are about it; Recent and Live Now leave it out. */
  currentId: string | null;
  /** A Folder's or Ask Knowledge's Change: the picker for it, on its current choice. */
  onChange: (kind: 'folder' | 'knowledge', current: string) => void;
  onRemove: () => void;
}) {
  let card: ReactNode;
  if (id === 'comments-here') card = <CommentsHereCard itemId={currentId} />;
  else if (id === 'here-now') card = <HereNowCard itemId={currentId} />;
  else if (id === 'recent') card = <RecentCard currentId={currentId} />;
  else if (id === 'live') card = <PanelLiveNow currentId={currentId} />;
  else if (id === 'waiting')
    card = <WaitingCard space={EVERY_SPACE} link={<CardLink view={INBOX} label="Inbox" />} />;
  else if (id === 'due')
    card = <DueSoonCard space={EVERY_SPACE} link={<CardLink view={INBOX} label="Inbox" />} />;
  else
    card = (
      <AddedWidget
        id={id}
        look="narrow"
        className="h-full"
        onChange={onChange}
        onRemove={onRemove}
      />
    );
  return (
    <Suspense fallback={<PanelWidgetSkeleton id={id.replace(':', '-')} title={name} />}>
      {card}
    </Suspense>
  );
}

const NONE: never[] = [];

/** Live Now across every space, the open item left out (This <Kind> and Here Now are about it). */
function PanelLiveNow({ currentId }: { currentId: string | null }) {
  const { viewerId } = useExplorer();
  const { dash, error } = useSpaceDash(null, true);
  const live = useMemo(
    () => (dash?.live ?? NONE).filter((l) => l.item.id !== currentId),
    [dash, currentId],
  );
  return (
    <LiveNowWidget
      live={live}
      loading={dash === null && !error}
      look="narrow"
      viewerId={viewerId}
      twoLine
    />
  );
}
