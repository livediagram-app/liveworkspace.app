'use client';

// Send To's dialog (liveworkspace/docs/specs/004-index/send-to.md "The dialog"): four large tiles, Plan, Knowledge Base,
// Slide Deck and Infographic, each its glyph, name and one line, or, out of reach, greyed with why. Plan and Knowledge
// Base close it and open their own pickers on the same selection; Slide Deck and Infographic turn it to their own step
// (SendToDocumentStep). Centred on screen, a bottom sheet on a phone.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { BrandMark, type BrandApp } from '@liveworkspace/brand';
import type { DocumentSendKind } from '@liveworkspace/index-client';
import type { AppName } from '@liveworkspace/sites';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { workbenchHelp } from '../primitives/WorkbenchHelp';
import { sendToHeroArt } from '@liveworkspace/ui/dialog-hero-art/send-to';
import { workbench } from '../../bindings';
import { indexClient } from '../../lib/index-client';
import { Dialog } from '../dialogs/Dialog';
import { sendToKnowledge } from '../send-to-knowledge/send-to-knowledge-entry';
import { canSendElements, sendElements } from '../send-to-plan/send-menu-item';
import type { SendToAsk } from './send-to-entry';
import { sendToTiles, type SendToTile, type SendToTileId } from './send-to-tiles';
import { elementsSelection, outlineHasWords, selectionOutline } from './selection-outline';
import { SendToDocumentStep, type DocumentClient } from './SendToDocumentStep';

export type SendToSession = { app: AppName; signedIn: boolean; offline: boolean };

// Every tile wears its destination app's logo; Slide Deck and Infographic are both livedocuments, told apart by name and line.
export const TILE_APP: Record<SendToTileId, BrandApp> = {
  plan: 'liveplanner',
  knowledge: 'liveknowledge',
  slides: 'livedocuments',
  infographic: 'livedocuments',
};

const DOCUMENT_KIND: Partial<Record<SendToTileId, DocumentSendKind>> = {
  slides: 'slides',
  infographic: 'infographic',
};

export function SendToDialog({
  ask,
  session,
  source,
  onClose,
  client = indexClient,
}: {
  ask: SendToAsk;
  session: SendToSession;
  // The open item, the source of every send from here.
  source: { itemId: string; title: string };
  onClose: () => void;
  client?: DocumentClient;
}) {
  const titleId = useId();
  const [kind, setKind] = useState<DocumentSendKind | null>(null);
  // The tile whose step is open: focus goes back to it when the step goes Back (or Escape), not to Close.
  const chosen = useRef<SendToTileId | null>(null);
  const tilesRef = useRef<HTMLDivElement>(null);

  // What Slide Deck and Infographic would send: the app's capture when it has one, else each element's words. Read
  // once, as the dialog opens: the selection is what it was when Send To was pressed.
  const outline = useMemo(() => {
    const captured = ask.knowledge?.();
    return selectionOutline(captured?.selection ?? elementsSelection(ask.elements), source.title);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- read on open
  }, []);

  const tiles = sendToTiles({
    app: session.app,
    signedIn: session.signedIn,
    offline: session.offline,
    planWords: !!ask.plan || canSendElements(ask.elements),
    knowledge: !!ask.knowledge,
    draftWords: outlineHasWords(outline),
  });

  useEffect(() => {
    workbench.track('UI', 'Opened', 'SendTo');
  }, []);
  // Runs after the tiles' dialog placed its own first focus, so the chosen tile wins.
  useEffect(() => {
    if (kind || !chosen.current) return;
    tilesRef.current
      ?.querySelector<HTMLButtonElement>(`[data-send-to-tile="${chosen.current}"]`)
      ?.focus();
    chosen.current = null;
  }, [kind]);

  const choose = (tile: SendToTile) => {
    if (!tile.available) return;
    const drafted = DOCUMENT_KIND[tile.id];
    if (drafted) {
      workbench.track('UI', 'Opened', 'SendToDocument');
      chosen.current = tile.id;
      setKind(drafted);
      return;
    }
    onClose();
    if (tile.id === 'plan') {
      if (ask.plan) ask.plan();
      else sendElements(ask.elements);
      return;
    }
    // Only offered with a capture (sendToTiles' `knowledge`).
    sendToKnowledge(ask.knowledge!());
  };

  // The tiles move as the grid they are drawn in (send-to.md "Keyboard, screen readers and touch"): Left and Right
  // across, wrapping; Up and Down a row, stopping at the edge; Home and End the first and last. On a phone the grid
  // is one column, so Up and Down step one tile. Tab reaches each.
  const onTilesKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-send-to-tile]')];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const next = tileAfterKey(e.key, at, buttons.length, tileColumns());
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };

  if (kind) {
    return (
      <SendToDocumentStep
        kind={kind}
        app={session.app}
        outline={outline}
        source={source}
        onBack={() => setKind(null)}
        onClose={onClose}
        client={client}
      />
    );
  }

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg" phoneSheet>
      <HeroDialogHeader
        art={sendToHeroArt}
        titleId={titleId}
        title="Send To"
        subtitle="Take what's selected to another app. It stays as it is here."
        help={workbenchHelp('sendTo')}
        onClose={onClose}
      />
      <div className="overflow-y-auto px-4 py-5 sm:px-6">
        <div
          role="group"
          aria-label="Destinations"
          ref={tilesRef}
          onKeyDown={onTilesKey}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {tiles.map((tile) => (
            <SendToTileButton key={tile.id} tile={tile} onChoose={() => choose(tile)} />
          ))}
        </div>
      </div>
    </Dialog>
  );
}

function SendToTileButton({ tile, onChoose }: { tile: SendToTile; onChoose: () => void }) {
  const lineId = useId();
  return (
    <button
      type="button"
      data-send-to-tile={tile.id}
      data-send-to-app={TILE_APP[tile.id]}
      aria-disabled={tile.available ? undefined : true}
      aria-describedby={lineId}
      onClick={onChoose}
      className={`group flex min-h-24 min-w-0 flex-col items-center gap-3 rounded-xl border p-4 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
        tile.available
          ? 'cursor-pointer border-slate-200 bg-white hover:border-brand-300 hover:bg-brand-50/60 active:bg-brand-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/60 dark:hover:bg-brand-500/10 dark:active:bg-brand-500/15'
          : 'cursor-not-allowed border-dashed border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40'
      }`}
    >
      <span
        aria-hidden
        className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
          tile.available
            ? 'bg-slate-100 text-slate-700 group-hover:bg-white dark:bg-slate-800 dark:text-slate-200 dark:group-hover:bg-slate-900'
            : 'bg-slate-100 text-slate-500 opacity-60 grayscale dark:bg-slate-800 dark:text-slate-400'
        }`}
      >
        <BrandMark app={TILE_APP[tile.id]} className="size-6" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span
          className={`text-sm font-semibold ${
            tile.available
              ? 'text-slate-800 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {tile.name}
        </span>
        <span
          id={lineId}
          data-send-to-line=""
          className="text-xs leading-snug text-slate-500 dark:text-slate-400"
        >
          {tile.line}
        </span>
      </span>
    </button>
  );
}

// The tiles' grid: two columns from Tailwind's `sm` up (the group's `sm:grid-cols-2`), one on a phone.
const TWO_COLUMNS = '(min-width: 40rem)';
export const tileColumns = (): number =>
  typeof window.matchMedia !== 'function' || window.matchMedia(TWO_COLUMNS).matches ? 2 : 1;

/** The tile a key moves to from `at`, in a grid of `count` tiles `columns` wide; null for a key that moves none. */
export function tileAfterKey(
  key: string,
  at: number,
  count: number,
  columns: number,
): number | null {
  switch (key) {
    case 'ArrowRight':
      return (at + 1) % count;
    case 'ArrowLeft':
      return (at - 1 + count) % count;
    case 'ArrowDown':
      return at + columns < count ? at + columns : at;
    case 'ArrowUp':
      return at - columns >= 0 ? at - columns : at;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
