import { lucideGlyph } from '@livediagram/ui';
import { lucideCheck } from '@liveworkspace/icons/lucide';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { ClosingActions, SignUpPromise } from '@/components/landing/AccountActions';
import { ClosingBanner } from '@/components/landing/ClosingBanner';
import { Apps } from '@/components/landing/Apps';
import { HeroActions } from '@/components/landing/HeroActions';
import { HubArt } from '@/components/landing/HubArt';
import { IntroTelemetry } from '@/components/landing/IntroTelemetry';
import { TourBand, TourLink } from '@/components/landing/TourBand';
import { Promises } from '@/components/landing/Promises';
import { Together } from '@liveworkspace/marketing-site/components/together/Together';
import { listedApps } from '@/lib/apps';
import './landing-motion.css';

const CheckIcon = lucideGlyph(lucideCheck, 14);

export const metadata: Metadata = { alternates: { canonical: '/' } };

// The hero's count of the apps, in words.
const COUNT_WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

// Every app is open source (each product's LICENSE). The second one changes for someone signed in (SignUpPromise).
const PROMISES: { key: string; text: ReactNode }[] = [
  { key: 'open-source', text: 'Open source' },
  { key: 'no-sign-up', text: <SignUpPromise /> },
  { key: 'no-trackers', text: 'No trackers or ads' },
];

// liveworkspace.app's front door (liveworkspace/docs/specs/010-site/site.md "The front door"): what liveworkspace
// is, the apps in it and how they join up, and the one account that ties them together.
export default function Home() {
  const apps = listedApps();
  return (
    <>
      <Header share />
      <main>
        {/* Fills the first screen less a 9rem peek, so the tour band shows under it, up to a 40rem cap so a big
            screen's hero holds its words and orbit, not empty bands (site.md "The front door", Height). */}
        <section className="hero-tall relative overflow-hidden [--hero-tall-header:64px] [--hero-tall-peek:9rem] [--hero-tall-cap:40rem]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_15%_0%,rgb(14_165_233/0.12),transparent_70%),radial-gradient(60%_60%_at_95%_30%,rgb(139_92_246/0.12),transparent_70%)] dark:bg-[radial-gradient(70%_60%_at_15%_0%,rgb(14_165_233/0.16),transparent_70%),radial-gradient(60%_60%_at_95%_30%,rgb(139_92_246/0.18),transparent_70%)]"
          />
          <div className="relative mx-auto grid w-full max-w-7xl flex-1 content-center items-center gap-10 px-4 pt-12 pb-14 sm:gap-12 sm:px-6 sm:pt-16 sm:pb-16 lg:grid-cols-[1fr_1fr] lg:gap-8 lg:pt-10 lg:pb-12">
            <div className="lw-rise text-center sm:text-left">
              <h1 className="text-[2.5rem] leading-[1.04] font-semibold tracking-[-0.03em] text-slate-900 sm:text-6xl lg:text-[4.25rem] dark:text-white">
                Everything your team makes,{' '}
                <span className="bg-gradient-to-r from-sky-600 via-indigo-500 to-violet-600 bg-clip-text text-transparent dark:from-sky-400 dark:via-indigo-300 dark:to-violet-400">
                  live
                </span>{' '}
                in one workspace.
              </h1>
              <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed sm:mx-0 sm:text-xl text-slate-600 dark:text-slate-300">
                {COUNT_WORDS[apps.length] ?? apps.length} real-time apps on one free account. Every
                link opens straight into the work, with everyone already in it.
              </p>
              <HeroActions />
              {/* The promises and the tour share one row. */}
              <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 sm:mt-8 sm:justify-start">
                <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm sm:gap-x-6 text-slate-500 dark:text-slate-400">
                  {PROMISES.map((p) => (
                    <li key={p.key} className="flex items-center gap-1.5">
                      <span className="text-emerald-600 dark:text-emerald-400">
                        <CheckIcon />
                      </span>
                      {p.text}
                    </li>
                  ))}
                </ul>
                <TourLink />
              </div>
            </div>
            <div className="lw-rise [animation-delay:150ms]">
              <HubArt />
            </div>
          </div>
        </section>
        <IntroTelemetry>
          <TourBand />
        </IntroTelemetry>

        <Apps />
        <Together />
        <Promises />

        <ClosingBanner title="One account. Every app. Always live.">
          <ClosingActions />
        </ClosingBanner>
      </main>
      <Footer />
    </>
  );
}
