'use client';
// Type (docs/specs/030-site/theme-studio.md "Type"): the heading and body faces, the heading weight and capitals, the
// heading sizes, Poster Headings and the body size, then the text styles as a ladder of samples with how many places use each.
import { useMemo } from 'react';
import { SegmentedToggle } from '@livesites/ui';
import {
  BASE_SIZE_MAX,
  BASE_SIZE_MIN,
  POSTER,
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
import { FontPicker } from './FontPicker';
import { CommitSlider, Switch } from './theme-ui';
import {
  biggestHeading,
  editType,
  scaleWord,
  setCapitals,
  setPosterHeadings,
} from './theme-studio-helpers';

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
      <FontPicker
        label="Heading"
        slot="heading"
        fontId={type.heading}
        onPick={(id) => setFont('heading', id)}
      />
      <FontPicker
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
        showDescription
        on={!!type.headingUpper}
        onChange={(on) => {
          setTheme((t) => setCapitals(t, on));
          track('Theme', 'Changed', 'SiteFont');
        }}
      />
      <CommitSlider
        label="Heading Sizes"
        // A site saved with a steeper scale is drawn at the most, so the slider rests there.
        value={Math.min(SCALE_MAX, type.scale)}
        min={SCALE_MIN}
        max={SCALE_MAX}
        step={0.005}
        format={scaleWord}
        ends={['Gentle', 'Bold']}
        note={(v) => biggestHeading(editType(theme, { scale: v }))}
        onCommit={(v) => {
          setTheme((t) => editType(t, { scale: Math.round(v * 1000) / 1000 }));
          track('Theme', 'Changed', 'SiteFont');
        }}
      />
      <Switch
        label="Poster Headings"
        description={`Short hero headings can reach ${POSTER.max[2]} px`}
        showDescription
        on={!!type.posterHeadings}
        onChange={(on) => {
          setTheme((t) => setPosterHeadings(t, on));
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
