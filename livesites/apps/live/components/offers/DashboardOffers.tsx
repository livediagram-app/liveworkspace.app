'use client';
// Let It Run Itself, on the dashboard (docs/specs/040-publishing/site-dashboard.md "What it shows"): the three ready-made
// rules this kind of site is suggested, each with its picture; with all of its own on, how many rules look after the
// site and which runs next.
import { useMinuteClock } from '@liveworkspace/automations-ui/screen-clock';
import { TemplatePicture } from '@liveworkspace/automations-ui/guided/TemplatePicture';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import { Button } from '@livesites/ui';
import { sitePicture } from '@/components/automations/site-picture-kinds';
import { momentWords } from '@/components/shortcuts/shortcut-words';
import { CardTitle, DashCard, TOUCH } from '@/components/site/dashboard/dash-ui';
import { useOffers } from './use-offers';

const NOBODY = { tabs: [], people: [], timeZone: 'UTC' };

/** "Next: Publish Every Friday, tomorrow at 17:00", or null with nothing set for a time. */
export function nextRuleWords(
  rules: readonly Pick<ItemListedRule, 'name' | 'enabled' | 'stats'>[],
  now: number,
): string | null {
  const [next] = rules
    .flatMap((r) => (r.enabled && r.stats.nextAt ? [{ name: r.name, at: r.stats.nextAt }] : []))
    .filter((r) => r.at > now)
    .sort((a, b) => a.at - b.at);
  return next ? `Next: ${next.name}, ${momentWords(next.at, now)}` : null;
}

export function DashboardOffers() {
  const offers = useOffers();
  const now = useMinuteClock();
  if (!offers) return null;
  const on = offers.rules.filter((r) => r.enabled).length;
  const shown = offers.allOn ? [] : offers.of(offers.suggested);
  if (!shown.length && on === 0) return null;
  const next = nextRuleWords(offers.rules, now);
  return (
    <DashCard part="rules" tint="slate" className="p-5 @2xl:p-6">
      {shown.length ? (
        <>
          <CardTitle part="rules" aside="Rules that look after the site, even with nobody in it.">
            Let It Run Itself
          </CardTitle>
          <ul
            aria-label="Let It Run Itself"
            data-rule-offers=""
            className="mt-4 grid gap-3 @xl:grid-cols-3"
          >
            {shown.map((t) => (
              <li key={t.id} className="flex">
                <button
                  type="button"
                  data-rule-offer={t.id}
                  onClick={() => offers.open(t)}
                  className="flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left outline-none transition hover:-translate-y-0.5 hover:border-brand-400 focus-visible:ring-2 focus-visible:ring-brand-500 active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500"
                >
                  <TemplatePicture steps={sitePicture(t.build(NOBODY).body)} tone="violet" />
                  <span className="flex flex-col gap-1 px-4 pb-4 pt-3">
                    <span className="text-[14px] font-semibold text-pretty text-slate-900 dark:text-slate-50">
                      {t.name}
                    </span>
                    <span className="text-[13px] text-pretty text-slate-600 dark:text-slate-400">
                      {t.description}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <CardTitle part="rules">
              {on === 1 ? '1 rule looks after this site' : `${on} rules look after this site`}
            </CardTitle>
            {next ? (
              <p className="mt-0.5 text-[13px] text-pretty text-slate-600 dark:text-slate-400">
                {next}
              </p>
            ) : null}
          </div>
          <Button size="sm" variant="secondary" className={TOUCH} onClick={offers.openAll}>
            See Rules
          </Button>
        </div>
      )}
    </DashCard>
  );
}
