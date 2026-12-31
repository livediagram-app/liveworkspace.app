'use client';
// A Features item's words in the Design panel (docs/specs/004-interface-design/site-editor.md "Right panel"; section-library.md
// "A feature's subtitle and detail"): with the item selected, its Title, Subtitle, Detail and Text as fields, and a quiet
// button for each optional part it has not (a detail kept hidden offers its own words back, "Show 2018 to 2022"); once an
// item has a part others lack, Add to All gives it to them. Details Sit appears once an item has a detail.
import { useEffect, useRef } from 'react';
import { lucidePlus } from '@liveworkspace/icons/lucide';
import { Tooltip, lucideGlyph } from '@livesites/ui';
import {
  findNode,
  sectionRoot,
  walkNodes,
  type Breakpoint,
  type FeatureDetails,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import {
  SLOTS,
  addItemPart,
  itemParts,
  setDetailsSit,
  takesItemParts,
  type ItemPart,
} from '@livesites/templates/site';
import { track } from '@/lib/telemetry';
import type { PropEditor } from '../SiteDesignPanel';
import { setSiteEditor } from '../site-editor-store';
import { PanelSection } from '../site-ui';
import { Field, PictureChoice } from './fields';
import { LiveText } from './LiveText';

const Plus = lucideGlyph(lucidePlus, 14);

const FIELDS = [
  { slot: SLOTS.itemTitle, label: 'Title' },
  { slot: SLOTS.itemSubtitle, label: 'Subtitle' },
  { slot: SLOTS.itemMeta, label: 'Detail' },
  { slot: SLOTS.itemText, label: 'Text' },
] as const;
const PARTS: readonly { part: ItemPart; label: string }[] = [
  { part: 'subtitle', label: 'Subtitle' },
  { part: 'meta', label: 'Detail' },
];
const SHOWN_WORDS_MAX = 24;
const brief = (s: string) =>
  s.length > SHOWN_WORDS_MAX ? `${s.slice(0, SHOWN_WORDS_MAX - 1).trimEnd()}…` : s;

const QUIET =
  'flex min-h-8 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2 py-1 text-[13px] font-medium text-slate-700 outline-none transition-colors duration-micro hover:border-brand-500 hover:bg-brand-50 hover:text-brand-800 focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none pointer-coarse:min-h-11 dark:border-slate-600 dark:text-slate-200 dark:hover:border-brand-400 dark:hover:bg-brand-400/10 dark:hover:text-brand-100';

const fieldId = (itemId: string, label: string) => `feature-${itemId}-${label.toLowerCase()}`;

type Props = {
  site: Site;
  section: SiteSection;
  /** The item selected, or a part of it. */
  itemId: string;
  /** The item itself is selected: its words show as fields. */
  whole: boolean;
  editorFor: (node: SiteNode, at?: Breakpoint) => PropEditor;
  commit: (fn: (s: Site) => Site) => void;
};

export function FeatureParts({ site, section, itemId, whole, editorFor, commit }: Props) {
  // The part just added, whose field takes the typing once it is there.
  const added = useRef<string | null>(null);
  const items = takesItemParts(section) ? itemParts(site, section) : [];
  const own = items.find((i) => i.id === itemId);
  useEffect(() => {
    if (!added.current) return;
    const field = document.getElementById(added.current);
    if (!(field instanceof HTMLInputElement)) return;
    added.current = null;
    field.focus();
    field.select();
  });
  const item = own && findNode(sectionRoot(site, section), itemId);
  if (!own || !item) return null;
  const add = (part: ItemPart, label: string, id?: string) => {
    if (id) {
      added.current = fieldId(id, label);
      // The item's own fields hold the new part's words to write over.
      setSiteEditor({
        selection: { sectionId: section.id, nodeId: id },
        editing: null,
        menu: null,
      });
    }
    commit((s) => addItemPart(s, section.id, part, id));
    track('Element', 'Added', part === 'meta' ? 'SiteItemDetail' : 'SiteItemSubtitle');
  };
  const missing = PARTS.filter((p) => own[p.part] === undefined);
  const lacking = PARTS.filter(
    (p) => own[p.part] !== undefined && items.some((i) => i[p.part] === undefined),
  );
  const nodes = whole ? [...walkNodes(item)] : [];
  return (
    <PanelSection title={whole ? 'Content' : 'Item Parts'}>
      {FIELDS.map(({ slot, label }) => {
        const n = nodes.find((x) => x.name === slot && !x.props.hidden);
        return n ? (
          <Field key={slot} label={label} inside>
            {/* Words are the page's at every size: Desktop's base. */}
            <LiveText
              key={n.id}
              id={fieldId(itemId, label)}
              label={label}
              field="text"
              base
              value={n.props.text ?? ''}
              multiline={slot === SLOTS.itemText}
              editor={editorFor(n, 'desktop')}
              inside
            />
          </Field>
        ) : null;
      })}
      {missing.length ? (
        <div className="flex gap-2">
          {missing.map(({ part, label }) => {
            const hidden = part === 'meta' ? own.hiddenMeta : undefined;
            return (
              <Tooltip
                key={part}
                label={hidden && brief(hidden) !== hidden ? `Show ${hidden}` : ''}
              >
                <button
                  type="button"
                  aria-label={hidden ? `Show ${hidden}` : undefined}
                  onClick={() => add(part, label, itemId)}
                  className={QUIET}
                >
                  {hidden ? null : <Plus className="shrink-0" />}
                  <span className="min-w-0 truncate">
                    {hidden ? `Show ${brief(hidden)}` : `Add ${label}`}
                  </span>
                </button>
              </Tooltip>
            );
          })}
        </div>
      ) : null}
      {lacking.map(({ part, label }) => (
        <button
          key={part}
          type="button"
          onClick={() => add(part, label)}
          className={`${QUIET} mt-2 w-full`}
        >
          <Plus className="shrink-0" />
          Add {label} to All {items.length}
        </button>
      ))}
      {own.meta === undefined ? null : (
        <p className="mt-2 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
          Detail is a short line, such as dates, a price or a time.
        </p>
      )}
    </PanelSection>
  );
}

/** An item's words with its detail, the short bright bar, where it would sit. */
function SitsGlyph({ at }: { at: FeatureDetails }) {
  const bar = (x: number, y: number, w: number, strong = false) => (
    <path
      d={`M${x} ${y}h${w}`}
      stroke="currentColor"
      strokeWidth={strong ? 3 : 2}
      strokeLinecap="round"
      opacity={strong ? 0.6 : 0.35}
    />
  );
  const detail = (x: number, y: number) => (
    <path d={`M${x} ${y}h11`} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
  );
  return (
    <svg viewBox="0 0 56 28" className="h-7 w-full max-w-14" aria-hidden>
      {at === 'above' ? (
        <>
          {detail(4, 4)}
          {bar(4, 11, 26, true)}
          {bar(4, 18, 44)}
          {bar(4, 24, 34)}
        </>
      ) : at === 'beside' ? (
        <>
          {bar(4, 7, 24, true)}
          {detail(41, 7)}
          {bar(4, 15, 40)}
          {bar(4, 21, 32)}
        </>
      ) : (
        <>
          {detail(4, 7)}
          {bar(23, 7, 22, true)}
          {bar(23, 15, 28)}
          {bar(23, 21, 22)}
        </>
      )}
    </svg>
  );
}

const SITS = [
  { value: 'above', label: 'Above' },
  { value: 'beside', label: 'Beside' },
  { value: 'column', label: 'Own Column' },
] as const;

/** Where a Features section's details sit, once one of its items shows one. */
export function DetailsSit({ site, section, commit }: Pick<Props, 'site' | 'section' | 'commit'>) {
  if (!takesItemParts(section) || !itemParts(site, section).some((i) => i.meta !== undefined))
    return null;
  const sits = sectionRoot(site, section).props.details ?? 'above';
  return (
    <PanelSection title="Details Sit">
      <PictureChoice
        label="Details Sit"
        tall
        value={sits}
        options={SITS.map((o) => ({ ...o, caption: true, picture: <SitsGlyph at={o.value} /> }))}
        onChange={(v) => {
          commit((s) => setDetailsSit(s, section.id, v));
          track('Element', 'Changed', 'SiteDetailsSit');
        }}
      />
      <p className="mt-2 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
        {sits === 'column' && section.variant !== 'features.list'
          ? 'The same for every item. This layout has no room for a column, so details sit above.'
          : 'The same for every item in this section.'}
      </p>
    </PanelSection>
  );
}
