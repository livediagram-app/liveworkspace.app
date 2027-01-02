'use client';
// Also Change While It's Up, in the timed changes' window (docs/specs/040-publishing/timed-changes.md "Closed for the
// Holidays"): the opening hours, a button or any other part, and a hidden section shown for the same dates.
import { useMemo } from 'react';
import { PanelField, PanelSelect } from '@liveworkspace/automations-ui/step-panels/panel-parts';
import { lucidePlus, lucideTrash2 } from '@liveworkspace/icons/lucide';
import { SHOW_SECTION, type ChangePart, type ShowSection } from '@livesites/design/automations';
import {
  pickPart,
  sectionHidden,
  sectionTitle,
  type PickedPart,
  type Site,
} from '@livesites/design/site';
import { lucideGlyph } from '@livesites/ui';
import { HINT, LABEL, PartFields } from './PartFields';

const PlusIcon = lucideGlyph(lucidePlus, 15);
const RemoveIcon = lucideGlyph(lucideTrash2, 15);

/** Also Change While It's Up: the opening hours where the site has some, and any other part. */
export function AlsoChange({
  site,
  parts,
  hours,
  onParts,
  onPick,
  onHours,
  section,
  onSection,
}: {
  site: Site;
  /** A hidden section shown for the same dates. */
  section: ShowSection | undefined;
  onSection: (section: ShowSection | null) => void;
  parts: readonly ChangePart[];
  hours: (PickedPart & { text: string }) | null;
  onParts: (parts: ChangePart[]) => void;
  onPick: () => void;
  onHours: (part: PickedPart) => void;
}) {
  const has = hours && parts.some((p) => p.node === hours.nodeId);
  return (
    <section aria-label="Also Change While It’s Up" className="flex flex-col gap-2.5">
      <h3 className={LABEL}>Also Change While It’s Up</h3>
      {parts.map((p, i) => {
        const at = pickPart(site, p.section, p.node);
        return (
          <div
            key={`${p.section}/${p.node}`}
            className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
          >
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 break-words text-[13px] font-semibold text-slate-900 dark:text-slate-50">
                {p.node === hours?.nodeId ? 'Opening hours' : (p.name ?? 'A part')}
              </p>
              <button
                type="button"
                aria-label={`Leave ${p.name ?? 'this part'} as It Is`}
                onClick={() => onParts(parts.filter((_, j) => j !== i))}
                className="touch-target relative grid size-7 cursor-pointer place-items-center rounded-md text-slate-600 outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RemoveIcon aria-hidden />
              </button>
            </div>
            {at.ok ? (
              <PartFields
                site={site}
                part={p}
                fields={at.part.fields}
                onChange={(next) => onParts(parts.map((o, j) => (j === i ? next : o)))}
              />
            ) : (
              <p className={HINT}>{at.why}</p>
            )}
          </div>
        );
      })}
      {hours && !has ? (
        <AddRow
          label="Opening Hours"
          line={`“${hours.text}” becomes “Closed for the holidays”`}
          onClick={() => onHours(hours)}
        />
      ) : null}
      <AddRow label="A Button or Another Part" line="Press it on the page" onClick={onPick} />
      <HiddenSection site={site} value={section} onChange={onSection} />
    </section>
  );
}

/** Show a Hidden Section: one the site keeps hidden, up for the same dates. Nothing where there is none to show. */
function HiddenSection({
  site,
  value,
  onChange,
}: {
  site: Site;
  value: ShowSection | undefined;
  onChange: (section: ShowSection | null) => void;
}) {
  const hidden = useMemo(
    () =>
      site.sections
        .filter((s) => sectionHidden(site, s))
        .map((s) => ({ id: s.id, name: sectionTitle(site, s) })),
    [site],
  );
  if (!hidden.length && !value) return null;
  return (
    <PanelField label="Show a Hidden Section">
      {(id) => (
        <PanelSelect
          id={id}
          value={value?.section ?? ''}
          onChange={(e) => {
            const picked = hidden.find((s) => s.id === e.target.value);
            onChange(
              picked
                ? {
                    kind: SHOW_SECTION,
                    section: picked.id,
                    name: picked.name,
                    show: true,
                    live: true,
                  }
                : null,
            );
          }}
        >
          <option value="">None</option>
          {value && !hidden.some((s) => s.id === value.section) ? (
            <option value={value.section}>{value.name ?? 'A section'}</option>
          ) : null}
          {hidden.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </PanelSelect>
      )}
    </PanelField>
  );
}

const AddRow = ({ label, line, onClick }: { label: string; line: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-left outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none dark:border-slate-700 dark:hover:bg-slate-800"
  >
    <span aria-hidden className="text-brand-700 dark:text-brand-300">
      <PlusIcon />
    </span>
    <span className="min-w-0">
      <span className="block text-[13px] font-medium text-slate-900 dark:text-slate-50">
        {label}
      </span>
      <span className={`block break-words ${HINT}`}>{line}</span>
    </span>
  </button>
);
