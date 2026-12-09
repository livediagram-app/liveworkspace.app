'use client';

// A cell's title box (docs/specs/026-plan/plan-board.md "Add a card", Work Tracker 1642): Add Card opens it in the
// button's place with the caret already in it, so the first key typed lands in the title. Enter adds the card and
// leaves the box open and empty for the next; Shift+Enter (or Open) adds it and opens it in full; Escape closes it; a
// press elsewhere closes it, adding a typed title first. An empty box makes no card. A small type chip under the
// title switches the card's type (and template) before it is saved, through the Add a Card menu hung from it.
import { useRef, useState } from 'react';
import { ITEM_TITLE_MAX, type ItemTypeDef } from '@liveplanner/items';
import { ChevronDownIcon, HoverCard, lucideGlyph, useClickOutside } from '@liveplanner/ui';
import { lucideMaximize2 } from '@liveworkspace/icons/lucide';
import { AddCardPopover } from './AddCardPopover';
import { CardTypeTile } from './CardTypeTile';
import { newCardOf, type NewCard } from './card-template-start';
import {
  ENTRY_CHIP_HINT,
  ENTRY_LABEL_HINT,
  ENTRY_NARROW_NAME,
  entryChipLabel,
  entryChoosable,
  entryKey,
  entryTitle,
} from './card-entry';
import { ACCENT_BG, accentVars, type PlanPalette } from './plan-palette';

const OpenGlyph = lucideGlyph(lucideMaximize2, 14);

// What the board does with a saved title: adds the card (opening it when asked) and answers its id.
export type EntryAdd = (card: NewCard, how: { open: boolean; after: string | null }) => string;

export function CardEntryBox({
  palette,
  types,
  type: firstType,
  start: firstStart,
  columnName,
  onAdd,
  onClose,
}: {
  palette: PlanPalette;
  // The types the board takes, for the type chip's menu.
  types: readonly ItemTypeDef[];
  // The type it starts with (the column's, or a chip's) and, from a chip's template, the card it starts from.
  type: ItemTypeDef;
  start?: NewCard;
  // For its accessible name: "Card title in To Do".
  columnName: string;
  onAdd: EntryAdd;
  // 'cancel' on Escape (focus goes back to Add Card); 'done' once a card is opened or a press elsewhere ends it.
  onClose: (how: 'cancel' | 'done') => void;
}) {
  const [start, setStart] = useState<NewCard>(firstStart ?? newCardOf(firstType));
  const [title, setTitle] = useState('');
  const [menu, setMenu] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement | null>(null);
  // The type chip, as state: the menu hangs from it once it is mounted.
  const [chip, setChip] = useState<HTMLButtonElement | null>(null);
  // The card this box made last: the next goes after it, so quick Enters keep their order before the board redraws.
  const last = useRef<string | null>(null);
  const type = types.find((t) => t.id === start.type) ?? firstType;
  const empty = entryTitle(title) === '';

  // Adds the typed title as a card (false when there is none to add).
  const save = (open: boolean): boolean => {
    const text = entryTitle(title);
    if (!text) return false;
    last.current = onAdd(
      { ...start, fields: { ...start.fields, title: text } },
      { open, after: last.current },
    );
    setTitle('');
    return true;
  };
  // A press anywhere else (another cell's Add Card too) ends it, keeping what was typed as a card. While the type menu
  // is open, a press outside is the menu's.
  useClickOutside(
    box,
    () => {
      save(false);
      onClose('done');
    },
    !menu,
  );
  const refocus = () => requestAnimationFrame(() => field.current?.focus());

  const choosable = entryChoosable(types);
  const chipLabel = entryChipLabel(type, start);
  const chipFace = (
    <>
      <CardTypeTile color={type.color} glyph={type.glyph} size={18} />
      {/* In a narrow box (a slot board's column) the name would be cut to "T…": only the small card shows, the name
          kept for assistive technology and in the chip's hover card. */}
      <span data-card-entry-type-name="" className={`truncate ${ENTRY_NARROW_NAME}`}>
        {chipLabel}
      </span>
    </>
  );
  return (
    <div
      ref={box}
      data-card-entry=""
      className="@container/entry relative overflow-hidden rounded-[var(--plan-card-r,12px)] border shadow-sm"
      style={{
        backgroundColor: palette.card,
        borderColor: palette.cardBorder,
        color: palette.text,
      }}
      // The board and the canvas never see the typing or the presses (their shortcuts, a card drag, a pan).
      onKeyDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {/* The chosen type's stripe down the left edge, as a card of it wears. */}
      <span
        aria-hidden
        className={`absolute inset-y-0 left-0 w-1 ${ACCENT_BG}`}
        style={accentVars(type.color)}
      />
      <textarea
        ref={(el) => {
          // Focused as it mounts: the first key typed after Add Card lands here.
          if (el && !field.current) el.focus();
          field.current = el;
        }}
        rows={1}
        value={title}
        maxLength={ITEM_TITLE_MAX}
        enterKeyHint="enter"
        placeholder="Card title"
        aria-label={`Card title in ${columnName}`}
        className="block max-h-24 w-full resize-none bg-transparent py-2 pl-3.5 pr-2.5 text-[length:calc(13px*var(--plan-text-scale,1))] font-medium leading-snug outline-none [field-sizing:content] placeholder:text-[var(--entry-muted)]"
        style={{ '--entry-muted': palette.muted } as React.CSSProperties}
        onChange={(e) => setTitle(e.target.value.replace(/[\r\n]+/g, ' '))}
        onKeyDown={(e) => {
          const key = entryKey({
            key: e.key,
            shiftKey: e.shiftKey,
            isComposing: e.nativeEvent.isComposing,
            keyCode: e.keyCode,
          });
          if (!key) return;
          e.preventDefault();
          if (key === 'cancel') onClose('cancel');
          else if (key === 'open') {
            if (save(true)) onClose('done');
          } else save(false);
        }}
      />
      <div className="flex items-center gap-1 pb-1.5 pl-2.5 pr-1.5">
        {choosable ? (
          <HoverCard
            title={chipLabel}
            description={ENTRY_CHIP_HINT}
            className="min-w-0"
            disabled={menu}
          >
            <button
              ref={setChip}
              type="button"
              data-card-entry-type=""
              aria-haspopup="menu"
              aria-expanded={menu}
              aria-label={`Card type: ${chipLabel}`}
              className="flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md py-0.5 pl-1 pr-1.5 text-[12px] font-medium transition hover:bg-black/5 focus-visible:outline-2 pointer-coarse:min-h-11 dark:hover:bg-white/10"
              style={{ color: palette.muted, outlineColor: palette.focus }}
              onClick={() => setMenu((m) => !m)}
            >
              {chipFace}
              <ChevronDownIcon size={12} />
            </button>
          </HoverCard>
        ) : (
          <HoverCard title={chipLabel} description={ENTRY_LABEL_HINT} className="min-w-0">
            <span
              data-card-entry-type=""
              className="flex min-w-0 items-center gap-1.5 py-0.5 pl-1 text-[12px] font-medium"
              style={{ color: palette.muted }}
            >
              {chipFace}
            </span>
          </HoverCard>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1">
          <HoverCard
            title="Open in Full"
            description="Add it and open the whole card. Shift+Enter."
          >
            <button
              type="button"
              aria-label="Open in Full"
              aria-disabled={empty}
              className="touch-target relative flex h-7 w-7 items-center justify-center cursor-pointer rounded-md transition hover:bg-black/5 focus-visible:outline-2 aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent dark:hover:bg-white/10"
              style={{ color: palette.muted, outlineColor: palette.focus }}
              onClick={() => {
                if (save(true)) onClose('done');
                else refocus();
              }}
            >
              <OpenGlyph />
            </button>
          </HoverCard>
          <button
            type="button"
            aria-disabled={empty}
            className="h-7 cursor-pointer rounded-md px-2.5 text-[12px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-50"
            style={{
              backgroundColor: palette.text,
              color: palette.card,
              outlineColor: palette.focus,
            }}
            onClick={() => {
              save(false);
              refocus();
            }}
          >
            Add
          </button>
        </span>
      </div>
      {menu ? (
        <AddCardPopover
          anchor={chip}
          types={types}
          heading="Card Type"
          palette={palette}
          onAdd={(card) => {
            setStart(card);
            refocus();
          }}
          onClose={() => {
            setMenu(false);
            refocus();
          }}
        />
      ) : null}
    </div>
  );
}
