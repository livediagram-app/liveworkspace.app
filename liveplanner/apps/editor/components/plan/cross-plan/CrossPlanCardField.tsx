'use client';

// A Card field linking to another plan's cards, in the card panel (docs/specs/026-plan/item-types.md "Card fields
// across plans" "On a card" and "The picker"). It draws as a same-plan Card field does (LinkedCardField: one bordered
// field, or chips when it holds several), each card from that plan's briefs, read with the reader's own access: its
// type's glyph, its ref as the quiet tag, its title, then its column as a status tag (a tick when done), or
// "Archived" / "In the Trash". A quiet line under it names the plan. Opening a card opens it in its plan, in a new
// tab. A plan the reader can't open shows each link as "A card in a plan you can't open" with a lock, and nothing
// else. The list searches that plan as people type (SEARCH_PAUSE_MS after the last key), by number, ref or title.
import { isComposingKey } from '@liveworkspace/ui';
import { lucideExternalLink } from '@liveworkspace/icons/lucide';
import { useEffect, useId, useRef, useState } from 'react';
import {
  CROSS_PLAN_UNREADABLE,
  cardKey,
  fieldCardIds,
  severalValue,
  storedLinkTypesOf,
  toggledValues,
  type CustomFieldDef,
} from '@liveplanner/items';
import type { CardBrief, CardBriefType } from '@liveplanner/api-schema';
import { CheckIcon, ChevronDownIcon, LockIcon, Tooltip, lucideGlyph } from '@liveplanner/ui';
import { AnchoredPopover } from '@liveworkspace/workbench/components/primitives/AnchoredPopover';
import { searchCardBriefs } from '../../../lib/api/card-briefs';
import { crossPlanCardHref } from '../../../lib/card-address';
import { FieldChips } from '../FieldChips';
import { LINK_LIST_MIN_PX } from '../LinkedCardField';
import { ACCENT_TEXT, accentVars } from '../plan-palette';
import { PlanTypeGlyph } from '../plan-type-glyph';
import { usePlan } from '../PlanContext';
import { keepBriefs, type PlanBriefs } from './brief-store';
import { useCrossPlanBriefs } from './useCrossPlanBriefs';

// The pause after the last key before the plan is searched.
export const SEARCH_PAUSE_MS = 250;

const SEVERAL = { kind: 'card', multiple: true } as const;
const OpenIcon = lucideGlyph(lucideExternalLink, 12);

type Search =
  | { state: 'searching' }
  | { state: 'done'; cards: readonly CardBrief[] }
  | { state: 'failed' }
  | { state: 'unreadable' };

// What a linked card reads as, from what is read of its plan.
type Shown =
  | { kind: 'card'; card: CardBrief; type: CardBriefType | undefined }
  | { kind: 'unreadable' }
  | { kind: 'missing' }
  | { kind: 'loading' }
  | { kind: 'failed' };

function shownOf(briefs: PlanBriefs | undefined, id: string): Shown {
  if (!briefs || briefs.status === 'loading') return { kind: 'loading' };
  if (briefs.status === 'unreadable') return { kind: 'unreadable' };
  const card = briefs.cards.get(id);
  if (card) return { kind: 'card', card, type: briefs.types.get(card.type) };
  if (briefs.missing.has(id)) return { kind: 'missing' };
  return briefs.status === 'failed' ? { kind: 'failed' } : { kind: 'loading' };
}

const UNREADABLE_TEXT = CROSS_PLAN_UNREADABLE;

// A shown card's words, for names and tooltips.
function shownName(s: Shown): string {
  switch (s.kind) {
    case 'card':
      return `${s.card.ref} ${s.card.title}`;
    case 'unreadable':
      return UNREADABLE_TEXT;
    case 'missing':
      return 'Missing card';
    case 'failed':
      return "Can't reach that plan right now";
    default:
      return 'Loading card';
  }
}

// Its column, done or not, or Archived / In the Trash.
function StatusTag({ card }: { card: CardBrief }) {
  const text = card.trashed ? 'In the Trash' : card.archived ? 'Archived' : card.column;
  if (!text) return null;
  const done = card.done && !card.trashed && !card.archived;
  return (
    <span
      className={`text-optical-line inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded px-1 align-middle text-[11px] font-medium ${
        done
          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
      }`}
    >
      {done ? <CheckIcon size={10} aria-hidden /> : null}
      {text}
    </span>
  );
}

// A linked card's glyph, ref, title and status, as the field and its chips draw it. Nothing is cut short: in a narrow
// column the ref, title and status flow as one line of text that wraps (up to three lines), so the ref and a readable
// title always show.
function CardFace({ shown, size }: { shown: Shown; size: 12 | 14 }) {
  if (shown.kind === 'unreadable')
    return (
      <span className="flex min-w-0 items-start gap-1 text-slate-600 dark:text-slate-400">
        <span aria-hidden className="mt-[3px] shrink-0">
          <LockIcon size={size - 2} />
        </span>
        <span className="text-optical-line line-clamp-2 min-w-0 italic [overflow-wrap:anywhere]">
          {UNREADABLE_TEXT}
        </span>
      </span>
    );
  if (shown.kind !== 'card')
    return (
      <span className="text-optical-line line-clamp-2 min-w-0 italic text-slate-600 [overflow-wrap:anywhere] dark:text-slate-400">
        {shown.kind === 'loading' ? 'Loading card…' : shownName(shown)}
      </span>
    );
  const { card, type } = shown;
  return (
    <span className="text-optical-line line-clamp-3 min-w-0 [overflow-wrap:anywhere]">
      {type ? (
        <span
          className={`mr-1 inline-block align-[-2px] ${ACCENT_TEXT}`}
          style={accentVars(type.color)}
        >
          <PlanTypeGlyph glyph={type.glyph} size={size} />
        </span>
      ) : null}
      <span className="mr-1 tabular-nums text-slate-600 dark:text-slate-400">{card.ref}</span>
      <span className="mr-1">{card.title}</span>
      <StatusTag card={card} />
    </span>
  );
}

export function CrossPlanCardField({
  id,
  label,
  field,
  value,
  ownerId,
  disabled,
  onSave,
}: {
  id: string;
  label: string;
  field: CustomFieldDef;
  value: unknown;
  ownerId: string;
  disabled: boolean;
  // A promise says when the save settles (the card panel's): until then the field shows what was picked.
  onSave: (next: string | string[] | undefined) => void | Promise<boolean>;
}) {
  const plan = usePlan();
  const announce = plan?.announce;
  const linkPlan = field.linkPlan!;
  const multiple = field.multiple === true;
  const saved = fieldCardIds(multiple ? SEVERAL : undefined, value);
  // What a pick wrote while its save is out, against the value it started from. A cross-plan write is checked against
  // the other plan, so it can take a moment: a second pick (or a remove) meanwhile builds on the first, never on the
  // stale value, so no chip is lost, whether or not its card is read yet. Dropped once the value moves (the save
  // landed, or someone else changed it) or the save settles.
  const [pending, setPending] = useState<{ base: string; next: string[] } | null>(null);
  const chosen = pending && pending.base === saved.join(',') ? pending.next : saved;
  const write = (next: string[]) => {
    const mine = { base: saved.join(','), next };
    setPending(mine);
    const done = onSave(severalValue(SEVERAL, next) as string[] | undefined);
    const clear = () => setPending((p) => (p === mine ? null : p));
    if (done) void done.then(clear, clear);
  };
  const briefs = useCrossPlanBriefs(ownerId, linkPlan, chosen);
  const planName = briefs?.status === 'ok' ? briefs.name : '';
  const typeIds = storedLinkTypesOf(field);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // The last answer, with the search it answers: any other search is still out.
  const [answered, setAnswered] = useState<{ key: string; search: Search } | null>(null);
  const [active, setActive] = useState(0);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [listWidth, setListWidth] = useState(LINK_LIST_MIN_PX);

  // The plan searched as people type: the first read at once, then after a pause; a stale answer is dropped.
  const typesKey = typeIds.join(',');
  const searchKey = `${ownerId}\n${linkPlan}\n${typesKey}\n${query}`;
  const search: Search = answered?.key === searchKey ? answered.search : { state: 'searching' };
  useEffect(() => {
    if (!open) return undefined;
    const ctrl = new AbortController();
    const key = `${ownerId}\n${linkPlan}\n${typesKey}\n${query}`;
    const timer = setTimeout(
      () => {
        void searchCardBriefs(
          ownerId,
          linkPlan,
          query.trim(),
          typesKey ? typesKey.split(',') : [],
          ctrl.signal,
        ).then((answer) => {
          if (ctrl.signal.aborted) return;
          if (answer.kind === 'ok') {
            keepBriefs(linkPlan, answer.briefs.plan.name, [], answer.briefs.types);
            setAnswered({ key, search: { state: 'done', cards: answer.briefs.cards } });
          } else setAnswered({ key, search: { state: answer.kind } });
        });
      },
      query ? SEARCH_PAUSE_MS : 0,
    );
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [open, query, ownerId, linkPlan, typesKey]);

  const found = search.state === 'done' ? search.cards : [];
  // A single field lists None first, to clear it, while nothing is typed: Enter on typed words never clears the link.
  const options: (CardBrief | null)[] = multiple || query.trim() ? [...found] : [null, ...found];
  const held = (c: CardBrief | null) => (c ? chosen.includes(c.id) : !chosen.length);

  const close = (refocus = true) => {
    setOpen(false);
    setQuery('');
    if (refocus) triggerRef.current?.focus();
  };
  const openList = () => {
    setActive(0);
    setListWidth(Math.max(LINK_LIST_MIN_PX, boxRef.current?.offsetWidth ?? 0));
    setAnchor(multiple ? boxRef.current : triggerRef.current);
    setOpen(true);
  };
  useEffect(() => {
    if (open) filterRef.current?.focus();
  }, [open]);

  const pick = (card: CardBrief | null) => {
    if (card) keepBriefs(linkPlan, planName || (briefs?.name ?? ''), [card], []);
    if (multiple) {
      if (card) write(toggledValues(chosen, card.id, cardKey));
      return;
    }
    if ((card?.id ?? undefined) !== chosen[0]) void onSave(card?.id);
    close();
  };
  const onListKey = (e: React.KeyboardEvent) => {
    if (isComposingKey(e)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((a) => Math.min(options.length - 1, Math.max(0, a + step)));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const o = options[active];
      if (o !== undefined) pick(o);
    } else if (e.key === 'Tab') close(false);
  };

  const openLabel = (s: Shown) =>
    s.kind === 'card'
      ? `Open ${s.card.ref} ${s.card.title}${planName ? ` in ${planName}` : ''} (opens in a new tab)`
      : '';

  const single = chosen[0] ? shownOf(briefs, chosen[0]) : null;
  const singleName = single ? shownName(single) : 'None';

  return (
    <div ref={boxRef} className="relative w-full">
      {multiple ? (
        <FieldChips
          ref={triggerRef}
          id={id}
          label={label}
          emptyText="None"
          disabled={disabled}
          open={open}
          listId={listId}
          onAdd={() => (open ? close() : openList())}
          onRemove={(key) => {
            write(chosen.filter((c) => c !== key));
            const gone = shownOf(briefs, key);
            announce?.(`Removed ${gone.kind === 'card' ? gone.card.ref : shownName(gone)}`);
          }}
          chips={chosen.map((cid) => {
            const shown = shownOf(briefs, cid);
            const body = <CardFace shown={shown} size={12} />;
            return {
              key: cid,
              name: shownName(shown),
              // A long title or the placeholder takes a second line rather than being cut.
              wrap: true,
              content:
                shown.kind === 'card' ? (
                  <Tooltip label={openLabel(shown)}>
                    <a
                      href={crossPlanCardHref(linkPlan, cid)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={openLabel(shown)}
                      className="block min-w-0 cursor-pointer rounded py-0.5 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:text-brand-300"
                    >
                      <>{body}</>
                    </a>
                  </Tooltip>
                ) : (
                  <span className="block min-w-0 py-0.5">{body}</span>
                ),
            };
          })}
        />
      ) : (
        <div
          className={`flex min-h-[34px] w-full items-center rounded-md border bg-white transition dark:bg-slate-900 ${
            open
              ? 'border-brand-500 ring-2 ring-brand-500/20'
              : 'border-slate-200 dark:border-slate-700'
          } ${disabled ? 'opacity-60' : ''}`}
        >
          <Tooltip label={singleName}>
            <button
              ref={triggerRef}
              id={id}
              type="button"
              disabled={disabled}
              aria-label={`${label}: ${singleName}`}
              aria-haspopup="listbox"
              aria-expanded={open}
              aria-controls={open ? listId : undefined}
              onClick={() => (open ? close() : openList())}
              onKeyDown={(e) => {
                if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                  e.preventDefault();
                  openList();
                }
              }}
              className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-1 pl-2 pr-1 text-left text-[13px] max-sm:text-[16px] outline-none enabled:cursor-pointer focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              {single ? (
                <span className="flex min-w-0 flex-1 items-center font-medium text-slate-800 dark:text-slate-100">
                  <CardFace shown={single} size={14} />
                </span>
              ) : (
                <span className="min-w-0 flex-1 truncate text-slate-500 dark:text-slate-400">
                  None
                </span>
              )}
              <span aria-hidden className="shrink-0 text-slate-400">
                <ChevronDownIcon size={12} />
              </span>
            </button>
          </Tooltip>
          {single?.kind === 'card' ? (
            <Tooltip label={openLabel(single)}>
              <a
                href={crossPlanCardHref(linkPlan, single.card.id)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={openLabel(single)}
                className="mr-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <OpenIcon />
              </a>
            </Tooltip>
          ) : null}
        </div>
      )}
      {planName ? (
        <p className="mt-1 truncate text-[11px] text-slate-600 dark:text-slate-400">
          In {planName}
        </p>
      ) : null}
      {open && anchor ? (
        <AnchoredPopover
          anchor={anchor}
          name={`Choose ${label}`}
          width={listWidth}
          onClose={() => close(false)}
        >
          <div className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <input
              ref={filterRef}
              type="search"
              value={query}
              placeholder={planName ? `Find a card in ${planName}` : 'Find a card'}
              aria-label={`Find a card for ${label}`}
              aria-controls={listId}
              aria-activedescendant={options.length ? `${listId}-${active}` : undefined}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onListKey}
              className="w-full border-b border-slate-200 bg-transparent px-2 py-1.5 text-[13px] max-sm:text-[16px] outline-none dark:border-slate-700"
            />
            <ul
              id={listId}
              role="listbox"
              aria-label={label}
              aria-multiselectable={multiple || undefined}
              aria-busy={search.state === 'searching' || undefined}
              className="max-h-60 overflow-y-auto py-1 outline-none"
            >
              {options.map((card, i) => {
                const selected = held(card);
                const t = card ? briefs?.types.get(card.type) : undefined;
                return (
                  <li
                    key={card?.id ?? 'none'}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={selected}
                    aria-label={card ? `${card.ref} ${card.title}, ${card.column}` : 'None'}
                    onPointerMove={() => setActive(i)}
                    onClick={() => pick(card)}
                    className={`flex cursor-pointer items-start gap-1.5 px-2 py-1.5 text-[13px] leading-snug max-sm:text-[16px] ${
                      i === active ? 'bg-slate-100 dark:bg-slate-800' : ''
                    } ${selected ? 'font-semibold' : ''}`}
                  >
                    {card ? (
                      <>
                        {t ? (
                          <span
                            className={`mt-[2px] shrink-0 ${ACCENT_TEXT}`}
                            style={accentVars(t.color)}
                          >
                            <PlanTypeGlyph glyph={t.glyph} size={14} />
                          </span>
                        ) : null}
                        <span className="mt-[2px] shrink-0 text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                          {card.ref}
                        </span>
                        <Tooltip label={card.title}>
                          <span className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">
                            {card.title}
                          </span>
                        </Tooltip>
                        <span className="mt-[1px]">
                          <StatusTag card={card} />
                        </span>
                        {multiple && selected ? (
                          <span
                            aria-hidden
                            className="mt-[3px] shrink-0 text-brand-700 dark:text-brand-400"
                          >
                            <CheckIcon size={12} />
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-slate-600 dark:text-slate-400">None</span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p
              role="status"
              className="px-2 pb-1.5 text-[12px] text-slate-600 empty:hidden dark:text-slate-400"
            >
              {search.state === 'searching'
                ? 'Searching…'
                : search.state === 'failed'
                  ? "Can't reach that plan right now."
                  : search.state === 'unreadable'
                    ? "You can't open that plan."
                    : found.length === 0
                      ? 'No cards match.'
                      : ''}
            </p>
          </div>
        </AnchoredPopover>
      ) : null}
    </div>
  );
}
