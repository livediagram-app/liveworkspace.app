'use client';

// The row card (docs/specs/009-elements/data-links.md "The row card"): a linked shape's record beside it, its fields,
// when it was read, the rule that styles it, Open in liveplanner and the Editor's Rules. Its reading, missing,
// no-access and paused states say why there are no values. Floats beside the shape on a wide screen; a bottom sheet
// on a phone.
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Button, Portal, relativeSince, SheetLinkIcon, lucideGlyph } from '@liveworkspace/ui';
import { lucideLock } from '@liveworkspace/icons/lucide';
import { dataRuleSentence } from '@livediagram/document';
import { knowledgePlaceHash } from '@liveworkspace/index-client';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { liveEmbedItemHref } from '@liveworkspace/workbench/components/live-embed/live-embed-target';
import { BottomSheet } from '@liveworkspace/workbench/components/primitives/BottomSheet';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useRelativeNow } from '@liveworkspace/workbench/lib/relative-now';
import { elementSelector } from '@liveworkspace/workbench/lib/canvas-selectors';
import { VIEWPORT_EDGE_MARGIN } from '@liveworkspace/workbench/lib/clamp-to-viewport';
import { dotOf, placeOf, type DataLinkView } from './data-link-view';
import type { DataLinkActions } from './data-link-store';

export const LockGlyph = /* @__PURE__ */ lucideGlyph(lucideLock, 14);

// The most fields the card lists before counting the rest (blueprint "Constants").
export const DATA_CARD_FIELDS_MAX = 12;
const CARD_W = 288;
const GAP = 12;

/** Where a linked record opens in liveplanner: a card at `#item=`, a row at its Sheet's tab. */
export function recordHref(view: DataLinkView, host: string): string {
  const base = liveEmbedItemHref('liveplanner', view.link.plan, host);
  if (view.link.source.kind === 'card')
    return `${base}${knowledgePlaceHash({ cardId: view.link.source.card })}`;
  return view.state === 'live' || view.state === 'missing'
    ? `${base}${knowledgePlaceHash({ tabId: view.read.tabId })}`
    : base;
}

function openRecord(view: DataLinkView) {
  window.open(recordHref(view, window.location.host), '_blank', 'noopener,noreferrer');
}

export function DataLinkCardBody({
  view,
  name,
  actions,
  elementId,
  phone = false,
  readAt,
}: {
  view: DataLinkView;
  // The source's latest read (a kept view's own may be older).
  readAt?: number;
  // The shape's words.
  name: string;
  actions: DataLinkActions;
  elementId: string;
  phone?: boolean;
}) {
  const now = useRelativeNow();
  const dot = dotOf(view);
  const title = name.trim() || 'Linked shape';
  const rulesButton = actions.canEdit ? (
    <Button
      variant="secondary"
      size={phone ? 'lg' : 'sm'}
      onClick={() => actions.openRules(elementId)}
    >
      Rules
    </Button>
  ) : null;

  if (view.state === 'locked') {
    return (
      <CardShell
        icon={<LockGlyph className="text-slate-500 dark:text-slate-400" />}
        title="Linked to a plan you can't open"
        subtitle={null}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          This shape shows how it last looked. Its values stay in the plan.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.signedIn ? <RequestAccess plan={view.link.plan} phone={phone} /> : null}
          {rulesButton}
        </div>
      </CardShell>
    );
  }
  if (view.state === 'reading') {
    return (
      <CardShell
        icon={<SheetLinkIcon className="text-slate-500" />}
        title={title}
        subtitle="Reading the plan…"
      >
        <div
          role="status"
          aria-label="Reading the plan"
          className="h-4 w-40 animate-pulse rounded bg-slate-100 motion-reduce:animate-none dark:bg-slate-800"
        />
      </CardShell>
    );
  }
  if (view.state === 'paused') {
    return (
      <CardShell
        icon={<SheetLinkIcon className="text-slate-500" />}
        title={title}
        subtitle="Paused"
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Can't reach the plan right now. Trying again when it changes or when you reopen the
          canvas.
        </p>
        {rulesButton ? <div className="mt-3 flex gap-2">{rulesButton}</div> : null}
      </CardShell>
    );
  }
  if (view.state === 'missing') {
    const card = view.link.source.kind === 'card';
    return (
      <CardShell
        icon={<SheetLinkIcon className="text-slate-500" />}
        title={title}
        subtitle={view.read.sourceName}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {card
            ? `This card is no longer on ${view.read.sourceName}.`
            : `This row is no longer in ${view.read.sourceName}.`}{' '}
          The shape keeps its last look.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {rulesButton}
          <Button variant="secondary" size={phone ? 'lg' : 'sm'} onClick={() => openRecord(view)}>
            Open in liveplanner
          </Button>
        </div>
      </CardShell>
    );
  }

  if (view.state !== 'live') return null;
  const { read, eval: result } = view;
  const fields = read.fields.slice(0, DATA_CARD_FIELDS_MAX);
  const more = read.fields.length - fields.length;
  const rule = result.matched >= 0 ? view.link.rules[result.matched] : undefined;
  return (
    <CardShell
      icon={
        <span
          aria-hidden
          className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate-400"
          style={dot ? { backgroundColor: dot } : undefined}
        />
      }
      title={title}
      subtitle={placeOf(view)}
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {fields.map((f, i) => (
          <div key={`${f}-${i}`} className="contents">
            <dt className="truncate text-slate-500 dark:text-slate-400">{f}</dt>
            <dd className="min-w-0 truncate font-medium text-slate-800 dark:text-slate-100">
              {result.record?.values[i] || (
                <span className="text-slate-500 dark:text-slate-400">Empty</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {more > 0 ? (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">and {more} more fields</p>
      ) : null}
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        Updated {relativeSince(Math.max(read.readAt, readAt ?? 0), now)}
      </p>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300" data-rule-matched="">
        {rule
          ? `Rule matched: ${dataRuleSentence(rule)}`
          : 'No rule matches: it keeps its own style'}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size={phone ? 'lg' : 'sm'}
          onClick={() => openRecord(view)}
          className={phone ? 'w-full' : ''}
        >
          Open in liveplanner
        </Button>
        {rulesButton}
        {phone && actions.canEdit ? (
          <Button variant="secondary" size="lg" onClick={() => actions.openLink(elementId)}>
            Change Row
          </Button>
        ) : null}
      </div>
    </CardShell>
  );
}

function CardShell({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <div className="mb-2 flex min-w-0 items-center gap-2">
        {icon}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
            {title}
          </p>
          {subtitle ? (
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          ) : null}
        </div>
      </div>
      {children}
    </div>
  );
}

function RequestAccess({ plan, phone }: { plan: string; phone: boolean }) {
  const [state, setState] = useState<'idle' | 'asking' | 'asked' | 'failed'>('idle');
  if (state === 'asked')
    return (
      <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
        Asked. You'll hear when it's shared with you.
      </p>
    );
  return (
    <>
      <Button
        size={phone ? 'lg' : 'sm'}
        disabled={state === 'asking'}
        onClick={() => {
          setState('asking');
          indexClient
            .requestAccess(plan)
            .then(() => setState('asked'))
            .catch(() => setState('failed'));
        }}
      >
        {state === 'asking' ? 'Asking…' : 'Request Access'}
      </Button>
      {state === 'failed' ? (
        <p role="alert" className="w-full text-xs text-rose-700 dark:text-rose-300">
          Couldn't ask. Try again in a moment.
        </p>
      ) : null}
    </>
  );
}

/** The card beside a shape (fixed, kept on screen), or a bottom sheet on a phone. */
export function DataLinkCardFloat({
  elementId,
  view,
  name,
  actions,
  readAt,
  onClose,
}: {
  elementId: string;
  view: DataLinkView;
  name: string;
  actions: DataLinkActions;
  readAt?: number;
  onClose: () => void;
}) {
  const phone = useIsMobileViewport();
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  // Follows the shape while the canvas pans or zooms: one rect read a frame, a state change only when it moves.
  useLayoutEffect(() => {
    if (phone) return;
    let raf = 0;
    const place = () => {
      const node = document.querySelector(elementSelector(elementId));
      if (node) {
        const r = node.getBoundingClientRect();
        const right = r.right + GAP;
        const left =
          right + CARD_W + VIEWPORT_EDGE_MARGIN <= window.innerWidth
            ? right
            : Math.max(VIEWPORT_EDGE_MARGIN, r.left - GAP - CARD_W);
        const top = Math.max(
          VIEWPORT_EDGE_MARGIN,
          Math.min(r.top, window.innerHeight - VIEWPORT_EDGE_MARGIN - 240),
        );
        setPos((p) => (p && p.left === left && p.top === top ? p : { left, top }));
      }
      raf = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [elementId, phone]);

  if (phone) {
    return (
      <BottomSheet onClose={onClose} zClassName="z-[var(--z-overlay)]" aria-label="Linked record">
        <div className="px-4 pb-3">
          <DataLinkCardBody
            view={view}
            name={name}
            actions={actions}
            elementId={elementId}
            readAt={readAt}
            phone
          />
        </div>
      </BottomSheet>
    );
  }
  if (!pos) return null;
  return (
    <Portal>
      <div
        role="dialog"
        aria-label="Linked record"
        data-data-link-card=""
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed z-[var(--z-popover)] rounded-xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/15 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/50"
        style={{ left: pos.left, top: pos.top, width: CARD_W }}
      >
        <DataLinkCardBody
          view={view}
          name={name}
          actions={actions}
          elementId={elementId}
          readAt={readAt}
        />
      </div>
    </Portal>
  );
}
