'use client';
// The contrast check under the swatches (docs/specs/030-site/theme-studio.md "Palette"): the words and icons that are
// hard to read where the site draws them, the worst few and then a count, each with Fix, and Fix All. The same check
// `read_site` and `change_site` answer with (@livesites/design/site site-contrast.ts).
import { useMemo } from 'react';
import { useSettled } from '@liveworkspace/workbench/hooks/ui/useSettled';
import { lucideCircleCheck, lucideTriangleAlert } from '@liveworkspace/icons/lucide';
import { Button, lucideGlyph } from '@livesites/ui';
import {
  CONTRAST_NAMED,
  failWords,
  fixSiteContrast,
  placeWords,
  siteContrast,
  type ContrastFail,
  type Site,
} from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';
import { track } from '@/lib/telemetry';
import { ratioText } from './theme-studio-helpers';

const Pass = lucideGlyph(lucideCircleCheck, 16);
const Warn = lucideGlyph(lucideTriangleAlert, 14);

export function ContrastCheck({
  site,
  commit,
}: {
  site: Site;
  commit: (fn: (s: Site) => Site) => void;
}) {
  const failing = useMemo(() => siteContrast(site), [site]);
  const settled = useSettled(site, SETTLE_MS);
  // The pairs no fix here reaches.
  const stuck = useMemo(() => new Set(fixSiteContrast(settled).left.map((f) => f.key)), [settled]);
  if (!failing.length) {
    return (
      <p
        role="status"
        className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
      >
        <Pass />
        All Text Passes Contrast
      </p>
    );
  }
  const fix = (key?: string) => {
    commit((s) => fixSiteContrast(s, key).site);
    track('Theme', 'Changed', 'SitePalette');
  };
  const rest = failing.length - CONTRAST_NAMED;
  return (
    <div role="status" className="space-y-1.5">
      {failing.slice(0, CONTRAST_NAMED).map((f) => (
        <FailRow
          key={f.key}
          site={site}
          fail={f}
          stuck={stuck.has(f.key)}
          onFix={() => fix(f.key)}
        />
      ))}
      {rest > 0 ? (
        <p className="pl-[22px] text-xs text-slate-500 dark:text-slate-400">
          {`And ${rest} more colour ${rest === 1 ? 'pair' : 'pairs'} hard to read.`}
        </p>
      ) : null}
      {failing.length > 1 ? (
        <Button
          variant="secondary"
          size="xs"
          disabled={failing.every((f) => stuck.has(f.key))}
          className="min-h-11 cursor-pointer md:min-h-7"
          onClick={() => fix()}
        >
          Fix All
        </Button>
      ) : null}
    </div>
  );
}

/** How long a colour rests before the fixes are worked out, so one being dragged never waits for them. */
const SETTLE_MS = 250;

function FailRow({
  site,
  fail,
  stuck,
  onFix,
}: {
  site: Site;
  fail: ContrastFail;
  stuck: boolean;
  onFix: () => void;
}) {
  const [first] = fail.places;
  const { more } = failWords(site, fail, kindLabel);
  const place = first ? placeWords(site, first, kindLabel) : null;
  const dark = fail.scheme === 'dark' ? ' in the Dark' : '';
  // A pair of the palette goes by its own name, with where it shows under it; any other by where it is.
  const name = `${fail.pair?.label ?? place}${dark}`;
  const under = [fail.pair ? place : null, more > 0 ? `${more} more like it` : null].filter(
    Boolean,
  );
  return (
    <div className="flex items-start gap-2 text-xs">
      <span className="mt-px shrink-0 text-amber-600 dark:text-amber-400">
        <Warn />
      </span>
      <span className="min-w-0 flex-1 break-words text-slate-700 dark:text-slate-200">
        {name}{' '}
        <span className="tabular-nums text-slate-500 dark:text-slate-400">
          {ratioText(fail.ratio)}, needs {fail.min}:1
        </span>
        {under.length ? (
          <span className="block text-slate-500 dark:text-slate-400">{under.join(', and ')}</span>
        ) : null}
        {stuck ? (
          <span className="block text-slate-500 dark:text-slate-400">
            No fix found. Unlock a colour, or change what is behind it.
          </span>
        ) : null}
      </span>
      <Button
        variant="ghost"
        size="xs"
        disabled={stuck}
        className="min-h-11 shrink-0 cursor-pointer md:-mt-1.5 md:min-h-7"
        aria-label={`Fix ${name}`}
        onClick={onFix}
      >
        Fix
      </Button>
    </div>
  );
}
