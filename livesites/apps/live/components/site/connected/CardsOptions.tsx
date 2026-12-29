'use client';
// A Cards section's choices (docs/specs/050-connected-content/connected-content.md "Cards"): its Show, Which Cards
// (board, column, type, Hide Done Cards, sort, how many) and Fields, each of the Show's slots with the card field it
// shows. Slots, sort and count are drawn, so a change shows at once without reading the plan again.
import type { ConnectedState } from '@livesites/design/site';
import {
  autoSlots,
  SHOW_SLOTS,
  SLOT_LABEL,
  slotChoices,
  type CardSlot,
  type SlotField,
} from '@liveworkspace/connected-content';
import {
  CARDS_COUNTS,
  CARDS_SHOW_CHOICES,
  CARDS_SORT_CHOICES,
  type ConnectDraft,
} from './connect-draft';
import { Field, SELECT, ShowToggle } from './option-parts';

const AUTO = '@auto';
const NONE = '@none';

/** The fields to map: the last read's (what the cards hold), else the plan's outline. */
function fieldsOf(draft: ConnectDraft, state: ConnectedState | null | undefined): SlotField[] {
  if (state && typeof state === 'object' && 'kind' in state && state.kind === 'cards')
    return state.fields;
  return draft.cardsOutline?.fields ?? [];
}

export function CardsOptions({
  draft,
  onChange,
  state,
}: {
  draft: ConnectDraft;
  onChange: (patch: Partial<ConnectDraft>) => void;
  state?: ConnectedState | null | undefined;
}) {
  const outline = draft.cardsOutline;
  const board = outline?.boards.find((b) => b.id === draft.board);
  const fields = fieldsOf(draft, state);
  const auto = autoSlots(fields);
  const label = (id: string) => fields.find((f) => f.id === id)?.label ?? '';
  const setSlot = (slot: CardSlot, value: string) => {
    const slots = { ...draft.slots };
    if (value === AUTO) delete slots[slot];
    else slots[slot] = value === NONE ? '' : value;
    onChange({ slots });
  };
  return (
    <div className="flex flex-col gap-3">
      <ShowToggle
        choices={CARDS_SHOW_CHOICES}
        value={draft.cardsShow}
        onChange={(cardsShow) => onChange({ cardsShow })}
      />
      <div className="flex flex-col gap-2.5">
        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">Which Cards</span>
        {outline && outline.boards.length ? (
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Board">
              <select
                className={SELECT}
                value={draft.board}
                onChange={(e) => onChange({ board: e.currentTarget.value, column: '' })}
              >
                <option value="">Every Board</option>
                {outline.boards.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Column">
              <select
                className={SELECT}
                value={draft.column}
                disabled={!board}
                onChange={(e) => onChange({ column: e.currentTarget.value })}
              >
                <option value="">Every Column</option>
                {board?.columns.map((c) => (
                  <option key={c.status} value={c.status}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2.5">
          {outline && outline.types.length > 1 ? (
            <Field label="Card Type">
              <select
                className={SELECT}
                value={draft.cardType}
                onChange={(e) => onChange({ cardType: e.currentTarget.value })}
              >
                <option value="">Every Type</option>
                {outline.types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Field label="Sort">
            <select
              className={SELECT}
              value={draft.sort}
              onChange={(e) =>
                onChange({ sort: e.currentTarget.value as ConnectDraft['sort'] })
              }
            >
              {CARDS_SORT_CHOICES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="How Many">
            <select
              className={SELECT}
              value={draft.cardsCount}
              onChange={(e) => onChange({ cardsCount: Number(e.currentTarget.value) })}
            >
              {CARDS_COUNTS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800 dark:text-slate-100">
          <input
            type="checkbox"
            checked={draft.hideDone}
            onChange={(e) => onChange({ hideDone: e.currentTarget.checked })}
            className="size-4 accent-cyan-600"
          />
          Hide Done Cards
        </label>
      </div>
      {fields.length ? (
        <div className="flex flex-col gap-2.5">
          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">Fields</span>
          <div className="grid grid-cols-2 gap-2.5">
            {(SHOW_SLOTS[draft.cardsShow] ?? []).map((slot) => {
              const chosen = draft.slots[slot];
              const value = chosen === undefined ? AUTO : chosen === '' ? NONE : chosen;
              const picks = auto[slot] ? `Automatic (${label(auto[slot])})` : 'Automatic (None)';
              return (
                <Field key={slot} label={SLOT_LABEL[slot]}>
                  <select
                    className={SELECT}
                    value={value}
                    onChange={(e) => setSlot(slot, e.currentTarget.value)}
                  >
                    <option value={AUTO}>{picks}</option>
                    <option value={NONE}>None</option>
                    {slotChoices(slot, fields).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </Field>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
