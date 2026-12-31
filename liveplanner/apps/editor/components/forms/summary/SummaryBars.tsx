// The Summary's figures (docs/specs/030-forms/forms.md "The Summary"): one row an answer over a thin bar, a big
// number, and an NPS's score beside its three groups. One hue: the bars show how many, and the figures beside them say
// it in ink, so nothing is read from colour alone.
import type { ReactNode } from 'react';
import {
  NPS_GROUPS,
  NPS_GROUP_NAMES,
  npsShareText,
  pointsText,
  sharePercent,
  type NpsGroup,
  type NpsResult,
} from '@liveplanner/forms';

export const SUMMARY_CARD =
  'rounded-xl border border-slate-200 bg-white p-5 max-sm:p-4 dark:border-slate-700/80 dark:bg-slate-900';
export const SUMMARY_MUTED = 'text-[13px] text-slate-500 dark:text-slate-400';

export const whole = (n: number) => n.toLocaleString('en-GB');
export const oneDecimal = (n: number) =>
  n.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 1 });

export function Figure({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div>
      <p className="text-[30px] font-semibold leading-none tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
        {value}
      </p>
      <p className={`mt-1.5 ${SUMMARY_MUTED}`}>{label}</p>
    </div>
  );
}

const NPS_RANGES: Readonly<Record<NpsGroup, string>> = {
  promoters: '9 or 10',
  passives: '7 or 8',
  detractors: '0 to 6',
};

// The score beside the three groups it comes from; the shares are the ones the score was worked out from.
export function Nps({ nps }: { nps: NpsResult }) {
  const score = nps.score ?? 0;
  return (
    <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
      <Figure
        // A true minus sign, as wide as the figures.
        value={score < 0 ? `−${-score}` : String(score)}
        label={`NPS score, from −100 to 100`}
      />
      <div className="min-w-0 flex-1 basis-64">
        <Bars
          rows={NPS_GROUPS.map((g) => ({
            label: NPS_GROUP_NAMES[g],
            hint: NPS_RANGES[g],
            count: nps.groups[g].count,
            share: npsShareText(nps.groups[g], nps.answered),
          }))}
          of={nps.answered}
        />
      </div>
    </div>
  );
}

const HEX = /^#[0-9a-f]{6}$/i;

export function Bars({
  rows,
  of,
  narrowLabels = false,
}: {
  // `hint` says what a row covers; `share` its share when it is not the count's own rounded one; `by` its change in
  // points since the round before, where the two compare.
  rows: readonly {
    label: string;
    count: number;
    hint?: string;
    share?: string;
    by?: number | undefined;
  }[];
  of: number;
  narrowLabels?: boolean;
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((row) => (
        <li
          key={row.label}
          className={narrowLabels ? 'flex items-center gap-3' : 'flex flex-col gap-1'}
        >
          <div
            className={`flex items-baseline gap-3 text-[14px] ${narrowLabels ? 'w-5 shrink-0 justify-end' : 'justify-between'}`}
          >
            <span className="flex min-w-0 items-center gap-2 break-words text-slate-800 dark:text-slate-100">
              {HEX.test(row.label) ? (
                <span
                  aria-hidden
                  className="size-3.5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)]"
                  style={{ background: row.label }}
                />
              ) : null}
              {row.label}
              {row.hint ? (
                <span className="text-[13px] text-slate-500 dark:text-slate-400">{row.hint}</span>
              ) : null}
            </span>
            {narrowLabels ? null : (
              <Share
                count={row.count}
                share={row.share ?? `${sharePercent(row.count, of)}%`}
                by={row.by}
              />
            )}
          </div>
          <div
            aria-hidden
            className={`h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 ${narrowLabels ? 'min-w-0 flex-1' : ''}`}
          >
            <div
              className="h-full rounded-full bg-brand-600 dark:bg-brand-400"
              style={{ width: `${of ? (row.count / of) * 100 : 0}%` }}
            />
          </div>
          {narrowLabels ? (
            <Share count={row.count} share={`${sharePercent(row.count, of)}%`} fixed />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function Share({
  count,
  share,
  by,
  fixed = false,
}: {
  count: number;
  share: string;
  by?: number | undefined;
  fixed?: boolean;
}) {
  return (
    <span
      className={`shrink-0 whitespace-nowrap text-[13px] tabular-nums text-slate-600 dark:text-slate-300 ${fixed ? 'w-20 text-right' : ''}`}
    >
      <strong className="font-semibold text-slate-900 dark:text-slate-50">{whole(count)}</strong>
      <span className="ml-1.5">{share}</span>
      {by === undefined ? null : (
        // A width of its own, so the shares stay in line down the rows.
        <span className="ml-2 inline-block w-14 text-right">{pointsText(by)}</span>
      )}
    </span>
  );
}
