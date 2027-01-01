import { PLATFORM_SITE } from '@liveworkspace/sites';
import { CheckIcon } from '@liveworkspace/ui';
import { BAND_CARD } from '@liveworkspace/marketing-site/lib/band-classes';
import { PRO } from '@/lib/plan';

const PLANS = [
  {
    name: 'Free',
    line: 'For as many people as you support.',
    points: [
      'No limit on people, records or actions',
      'Two performance reviews for each person',
      'Journeys, connected files and automations',
    ],
  },
  {
    name: 'Pro',
    line: 'One subscription across every liveworkspace app.',
    points: [
      'No limit on performance reviews',
      'Rating scales of your own, from 2 to 10 steps',
      'Higher limits in the other apps too',
    ],
  },
];

/** What is free and what Pro adds (livepeople/docs/specs/013-workspace/limits.md). A build with no Pro has no band. */
export function Pricing() {
  if (!PRO) return null;
  return (
    <section
      id="pricing"
      aria-labelledby="pricing-title"
      className="scroll-mt-20 border-t border-slate-200/70 dark:border-slate-800/70"
    >
      <div className="mx-auto max-w-5xl px-6 py-20 sm:py-24">
        <h2
          id="pricing-title"
          className="text-center text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100"
        >
          Free for everyone you support
        </h2>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {PLANS.map((plan) => (
            <div key={plan.name} className={`${BAND_CARD} p-8`}>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                {plan.name}
              </h3>
              <p className="mt-1 text-slate-600 dark:text-slate-300">{plan.line}</p>
              <ul className="mt-6 space-y-3">
                {plan.points.map((point) => (
                  <li key={point} className="flex gap-3 text-slate-700 dark:text-slate-200">
                    <CheckIcon
                      size={18}
                      aria-hidden
                      className="mt-0.5 shrink-0 text-brand-700 dark:text-brand-300"
                    />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center">
          <a
            href={`${PLATFORM_SITE.url}/pricing`}
            className="font-semibold text-brand-700 underline dark:text-brand-300"
          >
            See prices and limits
          </a>
        </p>
      </div>
    </section>
  );
}
