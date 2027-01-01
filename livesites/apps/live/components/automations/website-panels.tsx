'use client';

// The panels of the website's own kinds (docs/specs/013-workspace/automations.md "Triggers of its own", "Steps of its
// own", "Conditions of its own"), built from the platform's panel parts so each sits beside the shared kinds' as one
// family: what is picked from the open site is listed by the page or the app it is in, a pick the site no longer has
// stays as "(No Longer Here)" until another is made, and one left to pick asks for one. Loaded with the screen.

import {
  CONNECTED_CHANGED,
  WAITING_DAYS_MAX,
  type ChangesWaiting,
  type ConnectedChanged,
  type SectionDevice,
  type ShowSection,
} from '@livesites/design/automations';
import type {
  ActionPanelProps,
  ConditionPanelProps,
  TriggerPanelProps,
} from '@liveworkspace/automations-ui/kit';
import type { ItemUiOutline } from '@liveworkspace/automations-ui/item';
import {
  ChipToggles,
  PanelField,
  PanelNote,
  PanelSelect,
  WholeNumberInput,
} from '@liveworkspace/automations-ui/step-panels/panel-parts';
import { AtField, TimeZoneNote } from '@liveworkspace/automations-ui/step-panels/ScheduledPanel';
import { useSiteRefs, type SiteSectionRef } from './site-refs';
import { useCardColumns } from './card-columns';

const gone = (name: string | undefined, noun: string) => `${name || noun} (No Longer Here)`;

// The select's value for no one source: no item's id.
export const ANY_SOURCE = '*';

/** What changes: anything the site shows, or one item. */
export function ConnectedChangedPanel({
  trigger,
  onChange,
}: TriggerPanelProps<ConnectedChanged, ItemUiOutline>) {
  const { source: sources } = useSiteRefs();
  const value = trigger.source;
  // A copy's rule keeps the pick empty until one is made.
  const toPick = value === '';
  const { moves } = trigger;
  const plans = useCardColumns(value && value !== '' ? value : null);
  const pick = (id: string) => {
    if (!id) return;
    const name = sources.find((s) => s.id === id)?.name;
    onChange(
      id === ANY_SOURCE
        ? { kind: CONNECTED_CHANGED }
        : { kind: CONNECTED_CHANGED, source: id, ...(name ? { name } : {}) },
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <PanelField
        label="What"
        hint="It starts five minutes after the last edit, so an hour of writing is one run. Only what whoever made the rule can open is heard."
      >
        {(id, hintId) => (
          <PanelSelect
            id={id}
            aria-describedby={hintId}
            aria-invalid={toPick || undefined}
            value={value ?? ANY_SOURCE}
            onChange={(e) => pick(e.target.value)}
          >
            {toPick ? <option value="">Pick something the site shows</option> : null}
            <option value={ANY_SOURCE}>Anything Connected</option>
            {value && !sources.some((s) => s.id === value) ? (
              <option value={value}>{gone(trigger.name, 'Connected content')}</option>
            ) : null}
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name === s.app ? s.name : `${s.name} · ${s.app}`}
              </option>
            ))}
          </PanelSelect>
        )}
      </PanelField>
      {plans.columns.length > 0 || moves ? (
        <>
          <PanelField
            label="A Card Moves To"
            hint="Only when a card the site shows moves to this column. Any change starts it with none picked."
          >
            {(id, hintId) => (
              <PanelSelect
                id={id}
                aria-describedby={hintId}
                value={moves?.to ?? ''}
                onChange={(e) => {
                  const { moves: _was, ...rest } = trigger;
                  const to = e.target.value;
                  onChange(to ? { ...rest, moves: { to } } : rest);
                }}
              >
                <option value="">Any Change</option>
                {moves && !plans.columns.includes(moves.to) ? (
                  <option value={moves.to}>{moves.to}</option>
                ) : null}
                {plans.columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </PanelSelect>
            )}
          </PanelField>
          {moves ? (
            <PanelField label="Which Card">
              {(id) => (
                <PanelSelect
                  id={id}
                  value={moves.card ?? ''}
                  onChange={(e) => {
                    const card = plans.cards.find((c) => c.id === e.target.value);
                    onChange({
                      ...trigger,
                      moves: {
                        to: moves.to,
                        ...(card
                          ? { card: card.id, ...(card.title ? { title: card.title } : {}) }
                          : {}),
                      },
                    });
                  }}
                >
                  <option value="">Any Card</option>
                  {moves.card && !plans.cards.some((c) => c.id === moves.card) ? (
                    <option value={moves.card}>{gone(moves.title, 'A card')}</option>
                  ) : null}
                  {plans.cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title || 'Untitled Card'}
                    </option>
                  ))}
                </PanelSelect>
              )}
            </PanelField>
          ) : null}
        </>
      ) : null}
      {sources.length === 0 ? (
        <PanelNote>
          No page shows anything from another app yet. Add a section that does, such as Articles,
          and it is heard here.
        </PanelNote>
      ) : null}
    </div>
  );
}

/** How long changes may wait, and when it is checked. */
export function ChangesWaitingPanel({
  trigger,
  onChange,
  timeZone,
}: TriggerPanelProps<ChangesWaiting, ItemUiOutline>) {
  return (
    <>
      <PanelField
        label="Days"
        hint={`1 to ${WAITING_DAYS_MAX}, from the first change after the last publish. It starts once each time changes are left that long.`}
      >
        {(id, hintId) => (
          <WholeNumberInput
            compact
            id={id}
            hintId={hintId}
            min={1}
            max={WAITING_DAYS_MAX}
            value={trigger.days}
            onValue={(days) => onChange({ ...trigger, days })}
            className="w-28"
          />
        )}
      </PanelField>
      <AtField at={trigger.at} onChange={(at) => onChange({ ...trigger, at })} />
      <TimeZoneNote timeZone={timeZone} tail=". Checked daily at this time." />
    </>
  );
}

const DEVICES: readonly { value: SectionDevice; label: string }[] = [
  { value: 'tablet', label: 'Tablet' },
  { value: 'phone', label: 'Phone' },
];

// The sections as a select lists them: a page's together, in the order they stand.
function byPage(sections: readonly SiteSectionRef[]): [string, SiteSectionRef[]][] {
  const out: [string, SiteSectionRef[]][] = [];
  for (const s of sections) {
    const last = out.at(-1);
    if (last?.[0] === s.page) last[1].push(s);
    else out.push([s.page, [s]]);
  }
  return out;
}

/** Which section, and whether it is shown or hidden. */
export function ShowSectionPanel({
  action: step,
  onChange,
}: ActionPanelProps<ShowSection, ItemUiOutline>) {
  const { section: sections } = useSiteRefs();
  const known = sections.some((s) => s.id === step.section);
  const { except, ...plain } = step;
  return (
    <div className="flex flex-col gap-4">
      <PanelField label="Section">
        {(id) => (
          <PanelSelect
            id={id}
            aria-invalid={!step.section || undefined}
            value={step.section}
            onChange={(e) => {
              const picked = sections.find((s) => s.id === e.target.value);
              // Another section's devices are its own.
              if (picked) onChange({ ...plain, section: picked.id, name: picked.name });
            }}
          >
            {step.section ? null : <option value="">Pick a section</option>}
            {step.section && !known ? (
              <option value={step.section}>{gone(step.name, 'A section')}</option>
            ) : null}
            {byPage(sections).map(([page, list], i) => (
              <optgroup key={`${page}-${i}`} label={page}>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </PanelSelect>
        )}
      </PanelField>
      <PanelField label="Do">
        {(id) => (
          <PanelSelect
            id={id}
            value={step.show ? 'show' : 'hide'}
            onChange={(e) =>
              onChange(
                e.target.value === 'show' ? { ...step, show: true } : { ...plain, show: false },
              )
            }
          >
            <option value="show">Show It</option>
            <option value="hide">Hide It</option>
          </PanelSelect>
        )}
      </PanelField>
      {step.show ? (
        <ChipToggles
          label="Keep Hidden On"
          options={DEVICES}
          value={except ?? []}
          hint="Pick a device to leave it off there. With none, it shows everywhere."
          onChange={(next) => {
            const list = DEVICES.map((d) => d.value).filter((d) => next.includes(d));
            onChange({ ...plain, ...(list.length ? { except: list } : {}) });
          }}
        />
      ) : null}
      <PanelNote>
        {step.live
          ? 'It goes live by itself, with nobody’s unfinished edits. The section stays as its own Visibility says in the editor.'
          : 'Visitors see it with the next publish, so follow this with Publish Site. It changes the same switches as the section’s Visibility.'}
      </PanelNote>
    </div>
  );
}

/** A question about the site, asked or turned round. */
export function siteConditionPanel(is: string, isNot: string) {
  return function SiteConditionPanel({
    condition,
    onChange,
  }: ConditionPanelProps<{ kind: string; not?: true }, ItemUiOutline>) {
    return (
      <PanelField label="The Site">
        {(id) => (
          <PanelSelect
            id={id}
            value={condition.not ? 'not' : 'is'}
            onChange={(e) =>
              onChange({
                kind: condition.kind,
                ...(e.target.value === 'not' ? { not: true } : {}),
              })
            }
          >
            <option value="is">{is}</option>
            <option value="not">{isNot}</option>
          </PanelSelect>
        )}
      </PanelField>
    );
  };
}
