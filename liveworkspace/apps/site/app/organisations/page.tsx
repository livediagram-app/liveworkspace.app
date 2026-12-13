import { lucideGlyph } from '@livediagram/ui';
import {
  lucideArrowRight,
  lucideAtSign,
  lucideCheck,
  lucideDownload,
  lucideGitFork,
  lucideHistory,
  lucideLogIn,
  lucideShieldCheck,
  lucideUsers,
  lucideUserX,
} from '@liveworkspace/icons/lucide';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import type { Metadata } from 'next';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { ClosingBanner } from '@/components/landing/ClosingBanner';
import { Capture } from '@/components/organisations/Capture';
import {
  OrganisationClosingActions,
  OrganisationHeroActions,
} from '@/components/organisations/OrganisationActions';
import {
  CAPABILITIES,
  SAFEGUARDS,
  type Capability,
  type Tint,
} from '@/components/organisations/content';
import '../landing-motion.css';

// Organisations (liveworkspace/docs/specs/010-site/site.md "Organisations"; Work Tracker 1792, design A): the page for
// a company deciding to bring its teams to liveworkspace, drawn from the front door's own patterns: a split hero over
// the real People tab, a card per capability with its capture, the safeguards on the grey band, and the closing
// banner. Every claim links to the help article that says so (components/organisations/content.ts).

const TITLE = 'Organisations · liveworkspace';
const DESCRIPTION =
  'One organisation for every team in your company, in every liveworkspace app: admins who see everyone, allowed email domains, join approval, an audit log, AI switched off in one place, and Pro only for the teams you choose.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/organisations' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/organisations',
    siteName: 'liveworkspace',
    type: 'website',
  },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
};

const CheckIcon = lucideGlyph(lucideCheck, 14);
const ArrowIcon = lucideGlyph(lucideArrowRight, 16);
const UsersIcon = lucideGlyph(lucideUsers, 16);
const ShieldIcon = lucideGlyph(lucideShieldCheck, 16);

const EYEBROW =
  'text-sm font-semibold tracking-[.18em] text-slate-500 uppercase dark:text-slate-400';
const H2 =
  'mt-3 text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-5xl dark:text-white';
const LINK =
  'relative touch-target-y inline-flex w-fit items-center gap-1 font-semibold text-slate-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-white dark:focus-visible:outline-white';

// Each capability card's wash, from the side its words are on.
const WASH: Record<Tint, { left: string; right: string }> = {
  sky: {
    left: 'bg-linear-to-r from-sky-500/10 to-transparent to-50% dark:from-sky-400/10',
    right: 'bg-linear-to-l from-sky-500/10 to-transparent to-50% dark:from-sky-400/10',
  },
  violet: {
    left: 'bg-linear-to-r from-violet-500/10 to-transparent to-50% dark:from-violet-400/10',
    right: 'bg-linear-to-l from-violet-500/10 to-transparent to-50% dark:from-violet-400/10',
  },
  emerald: {
    left: 'bg-linear-to-r from-emerald-500/10 to-transparent to-50% dark:from-emerald-400/10',
    right: 'bg-linear-to-l from-emerald-500/10 to-transparent to-50% dark:from-emerald-400/10',
  },
  amber: {
    left: 'bg-linear-to-r from-amber-500/10 to-transparent to-50% dark:from-amber-400/10',
    right: 'bg-linear-to-l from-amber-500/10 to-transparent to-50% dark:from-amber-400/10',
  },
};

const SAFEGUARD_ICONS: Record<string, ReturnType<typeof lucideGlyph>> = {
  domains: lucideGlyph(lucideAtSign, 18),
  restricted: lucideGlyph(lucideUserX, 18),
  approval: lucideGlyph(lucideLogIn, 18),
  audit: lucideGlyph(lucideHistory, 18),
  export: lucideGlyph(lucideDownload, 18),
  'open-source': lucideGlyph(lucideGitFork, 18),
};

export default function OrganisationsPage() {
  const pro = proOn();
  const capabilities = CAPABILITIES.filter((c) => pro || !c.pro);
  const ticks = ['Free to start', ...(pro ? ['Pro for the teams you choose'] : []), 'Open source'];
  return (
    <>
      <Header />
      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_15%_0%,rgb(14_165_233/0.12),transparent_70%),radial-gradient(60%_60%_at_95%_30%,rgb(139_92_246/0.12),transparent_70%)] dark:bg-[radial-gradient(70%_60%_at_15%_0%,rgb(14_165_233/0.16),transparent_70%),radial-gradient(60%_60%_at_95%_30%,rgb(139_92_246/0.18),transparent_70%)]"
          />
          <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-10 lg:pt-20 lg:pb-24">
            <div className="lw-rise text-center sm:text-left">
              <p className={EYEBROW}>Organisations</p>
              <h1 className="mt-4 text-[2.5rem] leading-[1.04] font-semibold tracking-[-0.03em] text-balance text-slate-900 sm:text-6xl dark:text-white">
                Every team in your company, run from{' '}
                <span className="bg-gradient-to-r from-sky-600 via-indigo-500 to-violet-600 bg-clip-text text-transparent dark:from-sky-400 dark:via-indigo-300 dark:to-violet-400">
                  one place
                </span>
                .
              </h1>
              <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-pretty text-slate-600 sm:mx-0 sm:text-xl dark:text-slate-300">
                An organisation holds all of your company’s teams, in every liveworkspace app. Its
                admins see everyone in it, decide who can join
                {pro ? ', and pay for Pro only where it’s needed' : ', and set the rules once'}.
              </p>
              <OrganisationHeroActions />
              <ul className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-500 sm:mt-8 sm:justify-start dark:text-slate-400">
                {ticks.map((tick) => (
                  <li key={tick} className="flex items-center gap-1.5">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      <CheckIcon />
                    </span>
                    {tick}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lw-rise relative [animation-delay:150ms] sm:pb-6">
              <Capture
                name="people"
                title="Harbour Studio · People"
                alt="An organisation’s People tab: everyone in it with the teams they are in, its admins marked, and Make Admin or Remove Admin on each row."
                eager
              />
              <div
                aria-hidden
                className="absolute -bottom-1 left-4 hidden gap-3 sm:flex lg:-left-6"
              >
                <span className="flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-lg ring-1 shadow-slate-900/10 ring-slate-900/10 dark:bg-slate-800 dark:text-slate-100 dark:ring-white/10">
                  <span className="text-sky-600 dark:text-sky-400">
                    <UsersIcon />
                  </span>
                  <span className="text-optical-line">Everyone, with their teams</span>
                </span>
                <span className="flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-lg ring-1 shadow-slate-900/10 ring-slate-900/10 dark:bg-slate-800 dark:text-slate-100 dark:ring-white/10">
                  <span className="text-sky-600 dark:text-sky-400">
                    <ShieldIcon />
                  </span>
                  <span className="text-optical-line">Make Admin, Remove Admin</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="capabilities-title"
          className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16"
        >
          <p className={EYEBROW}>What an organisation gives you</p>
          <h2 id="capabilities-title" className={H2}>
            One place for every team.
          </h2>
          <div className="mt-10 flex flex-col gap-6 sm:mt-12 sm:gap-8">
            {capabilities.map((capability, i) => (
              <CapabilityCard key={capability.key} capability={capability} flip={i % 2 === 1} />
            ))}
          </div>
        </section>

        <section
          aria-labelledby="safeguards-title"
          className="mt-20 border-y border-slate-200 bg-slate-50 py-16 sm:mt-28 sm:py-24 dark:border-slate-800 dark:bg-slate-900/50"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <p className={EYEBROW}>Safeguards and controls</p>
            <h2 id="safeguards-title" className={H2}>
              Your company’s rules, held in every app.
            </h2>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-slate-600 dark:text-slate-300">
              The organisation’s rules hold however someone arrives: an invitation, a join link, a
              request, or a whole team moving in.
            </p>
            <ul className="mt-10 grid grid-cols-1 gap-4 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3">
              {SAFEGUARDS.map((safeguard) => {
                const Icon = SAFEGUARD_ICONS[safeguard.key]!;
                return (
                  <li key={safeguard.key}>
                    <a
                      href={safeguard.href}
                      className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-900/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:focus-visible:outline-white"
                    >
                      <span className="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-100 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/20">
                        <Icon aria-hidden />
                      </span>
                      <h3 className="mt-5 text-lg font-semibold text-slate-900 dark:text-white">
                        {safeguard.title}
                      </h3>
                      <p className="mt-2 flex-1 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {safeguard.text}
                      </p>
                      <span className="mt-5 inline-flex w-fit rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {safeguard.where}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
            <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <Capture
                name="restrict"
                alt="Restrict Members: Restrict to Email Domains is on, with harbourstudio.com as the allowed domain."
                className="mx-auto w-full max-w-md lg:max-w-none"
              />
              <Capture
                name="audit"
                title="Harbour Studio · Audit Log"
                alt="The organisation’s Audit Log: Person, Event, From and To filters, Export CSV, and each change with who made it and when."
              />
            </div>
          </div>
        </section>

        <ClosingBanner title="Bring your company’s teams together.">
          <OrganisationClosingActions line="Start free. Make the organisation with your first team, then bring the rest in." />
        </ClosingBanner>
      </main>
      <Footer />
    </>
  );
}

function CapabilityCard({ capability, flip }: { capability: Capability; flip: boolean }) {
  const wash = WASH[capability.tint][flip ? 'right' : 'left'];
  return (
    <article
      aria-labelledby={`${capability.key}-title`}
      className={`grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-6 sm:p-10 lg:grid-cols-2 lg:gap-12 lg:p-12 dark:border-slate-800 dark:bg-slate-900 ${wash}`}
    >
      <div className={flip ? 'lg:order-last' : ''}>
        <p className={EYEBROW}>{capability.eyebrow}</p>
        <h3
          id={`${capability.key}-title`}
          className="mt-3 text-2xl font-semibold tracking-tight text-balance text-slate-900 sm:text-3xl dark:text-white"
        >
          {capability.title}
        </h3>
        <p className="mt-4 text-base leading-relaxed text-pretty text-slate-600 sm:text-lg dark:text-slate-300">
          {capability.text}
        </p>
        <ul className="mt-6 grid gap-3 text-[15px] text-slate-700 dark:text-slate-200">
          {capability.points.map((point) => (
            <li key={point.text} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                <CheckIcon />
              </span>
              {point.href ? (
                <a
                  href={point.href}
                  className="underline decoration-slate-300 underline-offset-4 hover:decoration-slate-500 dark:decoration-slate-600 dark:hover:decoration-slate-400"
                >
                  {point.text}
                </a>
              ) : (
                point.text
              )}
            </li>
          ))}
        </ul>
        <a href={capability.link.href} className={`${LINK} mt-7`}>
          {capability.link.label} <ArrowIcon aria-hidden />
        </a>
      </div>
      <Capture
        name={capability.capture}
        {...(capability.captureTitle ? { title: capability.captureTitle } : {})}
        alt={capability.alt}
        className={capability.captureTitle ? '' : 'mx-auto w-full max-w-md'}
      />
    </article>
  );
}
