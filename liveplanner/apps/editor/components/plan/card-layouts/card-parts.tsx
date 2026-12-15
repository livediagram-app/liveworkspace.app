'use client';

// The card panel's parts, built once by the panel (ItemPanel.tsx) and arranged by the card type's layout
// (docs/specs/026-plan/item-types.md "Card layouts", plan-board.md "The card layouts"). Command Center ships with the
// panel; the other three load on first use, a skeleton of the panel's shape showing meanwhile, so a card opens as
// fast as it did.
import { lazy, Suspense, type ReactNode } from 'react';
import type {
  CardPanelLayout,
  Item,
  ItemFieldValue,
  ItemPatch,
  ItemTypeDef,
  LinkedGroup,
} from '@liveplanner/items';
import type { ComposerMode, ReplyTo } from './CardComposer';
import type { Progress } from './ProgressParts';
import type { FileChip } from './DetailParts';
import { CommandCenter } from './CommandCenter';

export type CardParts = {
  item: Item;
  type: ItemTypeDef;
  // The card's number as people say it ("WI-142").
  cardRef: string;
  statuses: readonly { status: string; name: string }[];
  statusNames: ReadonlyMap<string, string>;
  linkedGroups: readonly LinkedGroup[];
  canEdit: boolean;
  practice: boolean;
  // A sample card (the type editor's Layout tab): only a picture, its pictures drawn rather than fetched.
  sample: boolean;
  // Whether the pinned comment box shows (a Comments field and the right to comment, or Plan AI to ask), so an
  // empty feed only points below when something is there.
  hasComposer: boolean;
  mobile: boolean;
  maximised: boolean;
  embedded: boolean;
  now: number;
  onSave: (field: string, value: ItemFieldValue | undefined) => void | Promise<boolean>;
  onPatch: (patch: ItemPatch) => void;
  onOpen: (itemId: string) => void;
  // The type's colour, for the band, the hero and the rings.
  colour: string;
  trailRow: ReactNode;
  header: ReactNode;
  banner: ReactNode;
  // The title, at the size a layout draws it.
  title: (size: 'md' | 'lg' | 'xl', onHero?: boolean) => ReactNode;
  // The type's tabs: their bar and the picked one's panel.
  tabBar: ReactNode;
  tabPanel: ReactNode;
  pickTab: (id: string) => void;
  // The tab a field is on (its Comments, its Description), null when none shows it.
  tabOf: (field: string) => string | null;
  // The type's first Comments field, if it has one.
  commentsField: string | null;
  // The Details column: its heading, its rows, then the parts under them.
  detailsHeading: ReactNode;
  detailRows: ReactNode;
  detailsLabel: string;
  detailsInset: number;
  progress: Progress;
  blockers: readonly { itemId: string; text: string }[];
  files: readonly FileChip[];
  onAttachments?: (() => void) | undefined;
  pullRequests: ReactNode;
  repeatLine: ReactNode;
  madeChanged: ReactNode;
  repeatDialog: ReactNode;
  // The rows and every part under them, as the Details column (or a phone's Details tab) shows them.
  detailsBody: ReactNode;
  // The pinned composer and its state, shared with the header's Ask AI.
  composer: (placeholder?: string) => ReactNode;
  composerMode: ComposerMode;
  setReplyTo: (to: ReplyTo) => void;
};

const BentoHero = lazy(() => import('./BentoHero'));
const WorkConversation = lazy(() => import('./WorkConversation'));
const CardStory = lazy(() => import('./CardStory'));

/** The card's parts in its type's layout. */
export function CardLayoutView({ layout, parts }: { layout: CardPanelLayout; parts: CardParts }) {
  if (layout === 'command-center') return <CommandCenter parts={parts} />;
  return (
    <Suspense fallback={<LayoutSkeleton parts={parts} />}>
      {layout === 'bento-hero' ? (
        <BentoHero parts={parts} />
      ) : layout === 'work-conversation' ? (
        <WorkConversation parts={parts} />
      ) : (
        <CardStory parts={parts} />
      )}
    </Suspense>
  );
}

// The header as it will be and a calm body while a layout's code arrives (a moment, once a visit).
function LayoutSkeleton({ parts }: { parts: CardParts }) {
  return (
    <>
      {parts.trailRow}
      {parts.header}
      <div aria-busy className="flex flex-1 flex-col gap-3 px-6 py-4">
        <div className="h-8 w-2/3 animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
        <div className="h-24 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
        <div className="h-40 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
      </div>
    </>
  );
}
