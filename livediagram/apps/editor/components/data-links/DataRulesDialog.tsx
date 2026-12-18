'use client';

// Data Rules (docs/specs/009-elements/data-links.md "Data Rules"): a linked shape's rules, each a sentence ("When
// Status is Down → rose, thick"), the first that matches styling it; what its label and badge show; a live preview
// with the current record; Save, Unlink (keeping the shape as it looks now) and Cancel.
import { useId, useState } from 'react';
import { Button, DialogFooter } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { linkSheetHeroArt } from '@liveworkspace/ui/dialog-hero-art/link-sheet';
import {
  DATA_RULES_MAX,
  DATA_RULE_OPS,
  VALUELESS_OPS,
  dataRuleOpWords,
  evaluateDataLink,
  indexRecords,
  inkOn,
  lookFields,
  statusColourRules,
  type DataRule,
  type DataRuleOp,
  type ShapeDataLink,
  type ShapeElement,
} from '@livediagram/document';
import type { PlanRecordsRead } from '@liveworkspace/index-client';
import { noColour, standardGroup } from '@liveworkspace/workbench/components/colour/colour-options';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { ColourSwatchButton } from '@/components/colour/ColourSwatchButton';
import type { DataLinkView } from './data-link-view';

export type RulesPatch = Pick<ShapeDataLink, 'rules' | 'label' | 'badge'>;

const SELECT =
  'h-8 min-w-0 rounded-md border border-slate-200 bg-white px-1.5 text-sm text-slate-800 focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-500/20';
const ICON_BUTTON =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';
const FIELD_LABEL =
  'text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400';

const FILLS = {
  label: 'Fill',
  standard: [standardGroup('soft', 'light', 'hex')],
  leading: [noColour('none', 'Keep its own')],
};
const BORDERS = {
  label: 'Border',
  standard: [standardGroup('strong', 'light', 'hex')],
  leading: [noColour('none', 'Keep its own')],
};

// The test's words in the picker: "above" and "below" for numbers, as the sentence reads ("When Latency above 500").
const OP_LABEL = (op: DataRuleOp) => (op === 'above' || op === 'below' ? op : dataRuleOpWords(op));

const placeWords = (read: PlanRecordsRead, n: string | undefined) =>
  n === undefined ? '' : read.kind === 'rows' ? `, row ${n}` : `, ${n}`;

function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}

export function DataRulesDialog({
  element,
  view,
  followers,
  canEdit,
  onSave,
  onUnlink,
  onClose,
}: {
  element: ShapeElement & { dataLink: ShapeDataLink };
  view: DataLinkView | undefined;
  // How many shapes follow the same Sheet by the same key (a key link's whole set), this one included.
  followers: number;
  canEdit: boolean;
  onSave: (patch: RulesPatch) => void;
  onUnlink: (all: boolean) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const link = element.dataLink;
  const read: PlanRecordsRead | null =
    view && (view.state === 'live' || view.state === 'missing') ? view.read : null;
  const [rules, setRules] = useState<DataRule[]>(link.rules);
  const [label, setLabel] = useState<string | undefined>(link.label);
  const [badge, setBadge] = useState<string | undefined>(link.badge);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const fields = read?.fields ?? [];
  const draft: ShapeDataLink = {
    ...link,
    rules,
    ...(label ? { label } : { label: undefined }),
    ...(badge ? { badge } : { badge: undefined }),
  };
  const result = read ? evaluateDataLink(draft, indexRecords(read)) : null;
  const key = link.source.kind === 'key';
  const keyColumn = link.source.kind === 'key' ? link.source.column : '';
  const name = (element.label ?? '').trim() || 'This shape';
  const subtitle = !read
    ? "You can't open the plan this shape follows. You can unlink it; it keeps how it looks."
    : key
      ? `${followers} ${followers === 1 ? 'shape follows' : 'shapes follow'} ${read.sourceName} by ${keyColumn}. The first rule that matches styles each.`
      : `${name} follows ${read.itemName} › ${read.sourceName}${placeWords(read, result?.record?.n)}. The first rule that matches styles it.`;

  const setRule = (i: number, patch: Partial<DataRule>) =>
    setRules((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const setLook = (i: number, patch: Partial<DataRule['look']>) =>
    setRules((rs) =>
      rs.map((r, j) => {
        if (j !== i) return r;
        const look = { ...r.look, ...patch };
        for (const k of Object.keys(look) as (keyof typeof look)[])
          if (look[k] === undefined) delete look[k];
        return { ...r, look };
      }),
    );
  const firstField = fields.find((f) => f.trim().toLowerCase() === 'status') ?? fields[0] ?? '';
  const addRule = () =>
    setRules((rs) => [...rs, { field: firstField, op: 'is', value: '', look: {} }]);
  const presetField =
    rules[0]?.field && fields.includes(rules[0].field) ? rules[0].field : firstField;
  const preset = () => setRules(statusColourRules(presetField, read?.choices[presetField]));

  const previewLook = lookFields(draft, result?.matched ?? -1);
  const thick = previewLook.strokeWidth === 'thick' || previewLook.strokeWidth === 'extra-thick';

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="xl" phoneSheet className="max-h-[90vh]">
      <HeroDialogHeader
        art={linkSheetHeroArt}
        titleId={titleId}
        title="Data Rules"
        subtitle={subtitle}
        help={<HelpArticleLink article="dataLinks" variant="header" />}
        onClose={onClose}
        underHandle
      />
      {read && canEdit ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-x-5 gap-y-4 overflow-y-auto px-6 py-4 sm:grid-cols-[1fr_11rem]">
          <section className="flex min-w-0 flex-col gap-2">
            <h3 className={FIELD_LABEL}>Rules</h3>
            {rules.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No rules yet: the shape keeps its own style. Add one, or start from Status Colours.
              </p>
            ) : (
              <ol className="flex flex-col gap-1.5" aria-label="Rules">
                {rules.map((rule, i) => {
                  const choices = read.choices[rule.field] ?? [];
                  const missing = !fields.includes(rule.field);
                  const matchesNow = result?.matched === i;
                  return (
                    <li
                      key={i}
                      data-rule-row=""
                      onDragOver={(e) => {
                        if (dragFrom !== null) e.preventDefault();
                      }}
                      onDrop={() => {
                        if (dragFrom !== null && dragFrom !== i)
                          setRules((rs) => moved(rs, dragFrom, i));
                        setDragFrom(null);
                      }}
                      className={`flex flex-wrap items-center gap-1.5 rounded-lg border px-2 py-1.5 text-sm ${matchesNow ? 'border-brand-300 bg-brand-50/60 dark:border-brand-500/40 dark:bg-brand-500/10' : 'border-slate-200 dark:border-slate-700'}`}
                    >
                      <span
                        draggable
                        onDragStart={() => setDragFrom(i)}
                        onDragEnd={() => setDragFrom(null)}
                        aria-hidden
                        className="cursor-grab select-none px-0.5 text-slate-400 dark:text-slate-400"
                      >
                        ⋮⋮
                      </span>
                      <span className="font-medium text-slate-600 dark:text-slate-300">When</span>
                      <select
                        aria-label={`Rule ${i + 1} field`}
                        value={rule.field}
                        onChange={(e) => setRule(i, { field: e.target.value })}
                        className={`${SELECT} max-w-32`}
                      >
                        {missing ? (
                          <option value={rule.field}>{rule.field} (missing)</option>
                        ) : null}
                        {fields.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={`Rule ${i + 1} test`}
                        value={rule.op}
                        onChange={(e) => {
                          const op = e.target.value as DataRuleOp;
                          setRule(i, VALUELESS_OPS.has(op) ? { op, value: undefined } : { op });
                        }}
                        className={SELECT}
                      >
                        {DATA_RULE_OPS.map((op) => (
                          <option key={op} value={op}>
                            {OP_LABEL(op)}
                          </option>
                        ))}
                      </select>
                      {VALUELESS_OPS.has(rule.op) ? null : choices.length > 0 &&
                        (rule.op === 'is' || rule.op === 'isNot') ? (
                        <select
                          aria-label={`Rule ${i + 1} value`}
                          value={rule.value ?? ''}
                          onChange={(e) => setRule(i, { value: e.target.value })}
                          className={`${SELECT} max-w-32`}
                        >
                          <option value="">Pick…</option>
                          {choices.map((c) => (
                            <option key={c.v} value={c.v}>
                              {c.v}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          aria-label={`Rule ${i + 1} value`}
                          value={rule.value ?? ''}
                          maxLength={200}
                          inputMode={
                            rule.op === 'above' || rule.op === 'below' ? 'decimal' : undefined
                          }
                          onChange={(e) => setRule(i, { value: e.target.value })}
                          className={`${SELECT} w-24 px-2`}
                        />
                      )}
                      <span aria-hidden className="text-slate-400">
                        →
                      </span>
                      <ColourSwatchButton
                        {...FILLS}
                        label={`Rule ${i + 1} fill`}
                        value={rule.look.fill ?? 'none'}
                        swatch={rule.look.fill ?? 'transparent'}
                        none={!rule.look.fill}
                        onPick={(id) => setLook(i, { fill: id === 'none' ? undefined : id })}
                      />
                      <ColourSwatchButton
                        {...BORDERS}
                        label={`Rule ${i + 1} border`}
                        value={rule.look.stroke ?? 'none'}
                        swatch={rule.look.stroke ?? 'transparent'}
                        none={!rule.look.stroke}
                        onPick={(id) => setLook(i, { stroke: id === 'none' ? undefined : id })}
                      />
                      <label className="flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={rule.look.thick === true}
                          onChange={(e) =>
                            setLook(i, { thick: e.target.checked ? true : undefined })
                          }
                          className="h-3.5 w-3.5 accent-brand-600"
                        />
                        Thick
                      </label>
                      {matchesNow ? (
                        <span className="rounded-full bg-brand-100 px-1.5 py-0.5 text-[11px] font-medium text-brand-800 dark:bg-brand-500/20 dark:text-brand-100">
                          <span className="text-optical-line">Matches now</span>
                        </span>
                      ) : null}
                      <span className="ml-auto flex items-center">
                        <button
                          type="button"
                          aria-label={`Move rule ${i + 1} up`}
                          disabled={i === 0}
                          onClick={() => setRules((rs) => moved(rs, i, i - 1))}
                          className={ICON_BUTTON}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move rule ${i + 1} down`}
                          disabled={i === rules.length - 1}
                          onClick={() => setRules((rs) => moved(rs, i, i + 1))}
                          className={ICON_BUTTON}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove rule ${i + 1}`}
                          onClick={() => setRules((rs) => rs.filter((_, j) => j !== i))}
                          className={ICON_BUTTON}
                        >
                          ×
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={addRule}
                disabled={rules.length >= DATA_RULES_MAX || fields.length === 0}
              >
                Add Rule
              </Button>
              <Button variant="secondary" onClick={preset} disabled={!presetField}>
                Status Colours
              </Button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <FieldSelect label="Label shows" value={label} fields={fields} onChange={setLabel} />
              <FieldSelect label="Badge shows" value={badge} fields={fields} onChange={setBadge} />
            </div>
          </section>
          <section className="flex min-w-0 flex-col gap-2" aria-live="polite">
            <h3 className={FIELD_LABEL}>Preview</h3>
            <div className="flex items-center justify-center rounded-lg bg-slate-50 px-3 py-6 dark:bg-slate-800/50">
              <div
                data-rules-preview=""
                className="relative flex h-20 w-36 flex-col items-center justify-center rounded-lg px-2 text-center"
                style={{
                  backgroundColor: previewLook.fillColor ?? '#ffffff',
                  border: `${thick ? 3 : 1.5}px solid ${previewLook.strokeColor ?? '#94a3b8'}`,
                  color: previewLook.textColor ?? inkOn(previewLook.fillColor ?? '#ffffff'),
                }}
              >
                <span className="w-full truncate text-sm font-medium">{name}</span>
                {result?.label ? (
                  <span className="w-full truncate text-[11px] opacity-80">{result.label}</span>
                ) : null}
                {result?.badge ? (
                  <span className="absolute -bottom-2 right-2 flex h-[18px] items-center gap-1 rounded-full bg-white px-1.5 text-[10px] font-semibold text-slate-700 shadow-sm ring-1 ring-slate-900/10">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-slate-400"
                      style={
                        result.look?.stroke || result.look?.fill
                          ? { backgroundColor: result.look.stroke ?? result.look.fill }
                          : undefined
                      }
                    />
                    <span className="text-optical-centre">{result.badge}</span>
                  </span>
                ) : null}
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {!result?.record
                ? 'Its row is not in the plan now, so it keeps its last look.'
                : result.matched < 0
                  ? 'No rule matches: it keeps its own style.'
                  : `Rule ${result.matched + 1} matches now.`}
            </p>
          </section>
        </div>
      ) : (
        <div className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
          {read
            ? 'Only an Editor changes these rules.'
            : 'Its rules stay with it; unlinking keeps the shape exactly as it looks now.'}
        </div>
      )}
      <DialogFooter>
        {canEdit ? (
          <div className="mr-auto flex gap-2">
            <Button variant="secondary" onClick={() => onUnlink(false)} className="shrink-0">
              Unlink
            </Button>
            {key && followers > 1 ? (
              <Button variant="secondary" onClick={() => onUnlink(true)} className="shrink-0">
                Unlink All
              </Button>
            ) : null}
          </div>
        ) : null}
        <Button variant="secondary" onClick={onClose} className="shrink-0">
          Cancel
        </Button>
        {read && canEdit ? (
          <Button
            onClick={() =>
              onSave({
                rules: rules.map((r) =>
                  VALUELESS_OPS.has(r.op) ? { field: r.field, op: r.op, look: r.look } : r,
                ),
                label,
                badge,
              })
            }
            className="shrink-0"
          >
            Save
          </Button>
        ) : null}
      </DialogFooter>
    </Dialog>
  );
}

function FieldSelect({
  label,
  value,
  fields,
  onChange,
}: {
  label: string;
  value: string | undefined;
  fields: readonly string[];
  onChange: (v: string | undefined) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
      {label}
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        className={`${SELECT} w-full`}
      >
        <option value="">Nothing</option>
        {value && !fields.includes(value) ? <option value={value}>{value} (missing)</option> : null}
        {fields.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
    </label>
  );
}
