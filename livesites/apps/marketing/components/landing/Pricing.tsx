import { CheckIcon } from '@livesites/ui';
import { BAND_CARD } from '@liveworkspace/marketing-site/lib/band-classes';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { proHighlights } from '@liveworkspace/subscription';
import { proOn } from '@liveworkspace/subscription-ui/flag';

// Pricing (docs/specs/019-marketing/marketing-site.md "Pricing"): what is free, and what Pro, the platform's one
// subscription, adds for a site. Pro's figures come from the platform's own tiers (@liveworkspace/subscription), and
// its price in the visitor's currency is on liveworkspace.app's pricing page, so this page never states a sum that
// could drift. A build with Pro off has no Pro (subscription.md "The flag"): the band is not drawn at all.

const FREE = [
  'Every feature of the editor, Style and the Section Library',
  'Publish at your own livesites.app/live/name address',
  'Connected articles, docs, forms and sites',
  'Real-time collaboration, no account needed to build',
];

function proPoints(): string[] {
  // The platform's own steps up, less "Publish to the Web" (a knowledgebase's or a roadmap's; a site publishes free).
  const steps = proHighlights().filter((h) => h.key !== 'publish');
  return [
    'Your own domains, with automatic HTTPS',
    ...steps.map((h) => `${h.title}: ${h.detail.toLowerCase()}`),
  ];
}

function Points({ items }: { items: string[] }) {
  return (
    <ul className="mt-6 space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-slate-700 dark:text-slate-200">
          <CheckIcon
            size={18}
            aria-hidden
            className="mt-0.5 shrink-0 text-brand-700 dark:text-brand-400"
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function Pricing() {
  if (!proOn()) return null;
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20">
      <div className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className={EYEBROW}>Pricing</p>
          <h2
            id="pricing-title"
            className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100"
          >
            Free to build and publish
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-600 dark:text-slate-300">
            Almost every feature works on the free plan. Pro, one subscription across every
            liveworkspace app, adds your own domains and raises the limits.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <div className={`${BAND_CARD} p-8`}>
            <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Free</h3>
            <p className="mt-1 text-slate-600 dark:text-slate-300">
              For everyone, with no trial and no card.
            </p>
            <Points items={FREE} />
          </div>
          <div className={`${BAND_CARD} relative p-8 ring-2 ring-brand-600 dark:ring-brand-500`}>
            <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Pro</h3>
            <p className="mt-1 text-slate-600 dark:text-slate-300">
              A monthly subscription, for just you or a whole team.
            </p>
            <Points items={proPoints()} />
            <a
              href={`${PLATFORM_SITE.url}/pricing`}
              className="mt-8 inline-flex h-11 items-center rounded-full bg-brand-700 px-5 font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              <span className="text-optical-line">See Prices and Limits</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
