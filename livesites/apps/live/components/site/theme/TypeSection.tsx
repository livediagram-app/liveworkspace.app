'use client';
// Type (docs/specs/030-site/theme-studio.md "Type"): the heading and body faces, the heading weight and capitals, the
// contrast between sizes and the body size, then the text styles as a ladder of samples with how many places use each.
import { useEffect, useMemo, useState } from 'react';
import { lucideCheck, lucideChevronDown } from '@liveworkspace/icons/lucide';
import { SegmentedToggle, lucideGlyph } from '@livesites/ui';
import {
  BASE_SIZE_MAX,
  BASE_SIZE_MIN,
  googleFontsHref,
  SCALE_MAX,
  SCALE_MIN,
  bodyFontId,
  siteFont,
  snapWeight,
  TEXT_STYLE_LABELS,
  TEXT_STYLES,
  textStyleSpec,
  textStyleUses,
  type Site,
  type SiteTheme,
} from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import { loadSiteFonts } from '../SiteFrame';
import { CommitSlider, Switch } from './theme-ui';
import { editType, fontsByCategory, scaleWord, setCapitals } from './theme-studio-helpers';

const FONT_GROUPS = { heading: fontsByCategory('heading'), body: fontsByCategory('body') };

const Chevron = lucideGlyph(lucideChevronDown, 14);
const Tick = lucideGlyph(lucideCheck, 14);

const WEIGHT_NAMES: Record<number, string> = {
  400: 'Regular',
  500: 'Medium',
  600: 'Semibold',
  700: 'Bold',
  800: 'Extra Bold',
  900: 'Black',
};

export function TypeSection({
  site,
  setTheme,
}: {
  site: Site;
  setTheme: (fn: (t: SiteTheme) => SiteTheme) => void;
}) {
  const theme = site.theme;
  const { type } = theme;
  const heading = siteFont(type.heading);
  const weight = snapWeight(type.heading, type.headingWeight);
  const setFont = (slot: 'heading' | 'body', id: string) => {
    setTheme((t) =>
      slot === 'heading'
        ? editType(t, { heading: id, headingWeight: snapWeight(id, t.type.headingWeight) })
        : editType(t, { body: id }),
    );
    track('Theme', 'Changed', 'SiteFont');
  };
  return (
    <div className="space-y-3">
      <FontRow
        label="Heading"
        slot="heading"
        fontId={type.heading}
        onPick={(id) => setFont('heading', id)}
      />
      <FontRow
        label="Body"
        slot="body"
        fontId={bodyFontId(type.body)}
        onPick={(id) => setFont('body', id)}
      />
      {heading.weights.length > 1 ? (
        // Its label inside its track, as Heading and Body carry theirs (never a row above it).
        <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 py-0.5 pl-2.5 pr-0.5 dark:border-slate-700 dark:bg-slate-800">
          <span className="w-14 shrink-0 text-xs text-slate-500 dark:text-slate-400">Weight</span>
          <SegmentedToggle
            label="Heading Weight"
            fill
            className="min-w-0 flex-1 border-0! bg-transparent! p-0!"
            value={String(weight)}
            onChange={(v) => {
              setTheme((t) => editType(t, { headingWeight: Number(v) }));
              track('Theme', 'Changed', 'SiteFont');
            }}
            options={heading.weights.map((w) => ({
              value: String(w),
              label: String(w),
              description: `${WEIGHT_NAMES[w] ?? 'Weight'} headings`,
            }))}
          />
        </div>
      ) : null}
      <Switch
        label="Capitals"
        description="Set every heading in capitals"
        on={!!type.headingUpper}
        onChange={(on) => {
          setTheme((t) => setCapitals(t, on));
          track('Theme', 'Changed', 'SiteFont');
        }}
      />
      <CommitSlider
        label="Contrast Between Sizes"
        value={type.scale}
        min={SCALE_MIN}
        max={SCALE_MAX}
        step={0.005}
        format={(v) => `${scaleWord(v)} · ${v.toFixed(3)}`}
        onCommit={(v) => {
          setTheme((t) => editType(t, { scale: Math.round(v * 1000) / 1000 }));
          track('Theme', 'Changed', 'SiteFont');
        }}
      />
      <CommitSlider
        label="Body Size"
        value={type.baseSize}
        min={BASE_SIZE_MIN}
        max={BASE_SIZE_MAX}
        step={1}
        format={(v) => `${v} px`}
        onCommit={(v) => {
          setTheme((t) => editType(t, { baseSize: v }));
          track('Theme', 'Changed', 'SiteFont');
        }}
      />
      <TextLadder site={site} />
    </div>
  );
}

function FontRow({
  label,
  slot,
  fontId,
  onPick,
}: {
  label: string;
  slot: 'heading' | 'body';
  fontId: string;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const face = siteFont(fontId);
  useEffect(() => {
    if (open)
      loadSiteFonts(googleFontsHref(FONT_GROUPS[slot].flatMap((g) => g.fonts.map((f) => f.id))));
  }, [open, slot]);
  const listId = `site-font-${label.toLowerCase()}`;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-left hover:border-slate-300 hover:bg-slate-50 md:min-h-9 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
      >
        <span className="w-14 shrink-0 text-xs text-slate-500 dark:text-slate-400">{label}</span>
        <span
          className="min-w-0 flex-1 truncate text-[15px] text-slate-900 dark:text-slate-100"
          style={{ fontFamily: face.stack }}
        >
          {face.label}
        </span>
        <span className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}>
          <Chevron />
        </span>
      </button>
      {open ? (
        <div
          id={listId}
          role="group"
          aria-label={`${label} Face`}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setOpen(false);
            }
          }}
          className="mt-1 max-h-64 overflow-y-auto rounded-md border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
        >
          {FONT_GROUPS[slot].map((g) => (
            <div key={g.category} className="py-1">
              <p className="px-2 pb-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                {g.label}
              </p>
              {g.fonts.map((f) => {
                const on = f.id === fontId;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      if (!on) onPick(f.id);
                      setOpen(false);
                    }}
                    className={`flex min-h-11 w-full cursor-pointer items-center gap-2 rounded px-2 text-left text-[15px] md:min-h-8 ${
                      on
                        ? 'bg-brand-50 text-brand-900 dark:bg-brand-950 dark:text-brand-100'
                        : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                    style={{ fontFamily: f.stack }}
                  >
                    <span className="min-w-0 flex-1 truncate">{f.label}</span>
                    {on ? <Tick /> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The text styles at their Desktop sizes (a big one drawn smaller, its size in the label), with their use counts. */
function TextLadder({ site }: { site: Site }) {
  const theme = site.theme;
  const heading = siteFont(theme.type.heading);
  const body = siteFont(bodyFontId(theme.type.body));
  const uses = useMemo(
    () => Object.fromEntries(TEXT_STYLES.map((id) => [id, textStyleUses(site, id)])),
    [site],
  );
  return (
    <ol
      aria-label="Text Styles"
      className="space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800"
    >
      {TEXT_STYLES.map((id) => {
        const spec = textStyleSpec(theme, id);
        const n = uses[id] ?? 0;
        return (
          <li key={id} className="flex items-baseline gap-2">
            <span
              className="min-w-0 flex-1 truncate text-slate-900 dark:text-slate-100"
              style={{
                fontFamily: (spec.heading ? heading : body).stack,
                fontSize: Math.min(spec.desktop, 34),
                fontWeight: spec.weight,
                letterSpacing: `${spec.tracking}em`,
                lineHeight: 1.2,
                textTransform: spec.upper ? 'uppercase' : undefined,
              }}
            >
              {TEXT_STYLE_LABELS[id]}
            </span>
            <span className="shrink-0 text-right text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {Math.round(spec.desktop)} px · {n === 1 ? '1 place' : `${n} places`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
