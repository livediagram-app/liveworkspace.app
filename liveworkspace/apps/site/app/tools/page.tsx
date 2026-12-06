import { lucideArrowRight } from '@liveworkspace/icons/lucide';
import { CodeSnippet } from '@liveworkspace/marketing-site/components/ai/CodeSnippet';
import {
  BAND_CARD,
  BAND_LEAD,
  BAND_SECTION,
  BAND_TITLE,
} from '@liveworkspace/marketing-site/lib/band-classes';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import {
  EXTENSION_HELP_PATH,
  extensionInstallUrl,
} from '@liveworkspace/settings-ui/extension-links';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { buttonClassName, ButtonContent, lucideGlyph } from '@liveworkspace/ui';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { PopupArt, TerminalArt } from '@/components/tools/ToolsArt';

// Extension and CLI (liveworkspace/docs/specs/010-site/site.md "Extension and CLI"): the browser extension and the
// command line, the two ways to reach every app from outside its tab, on one page beside Build with AI. Linked from
// the footer and the sitemap only, for now (owner, 2026-12-06).

const ArrowIcon = lucideGlyph(lucideArrowRight, 16);

const TITLE = 'Extension and CLI · liveworkspace';
const DESCRIPTION =
  'Every liveworkspace app from any tab, with the browser extension, and from your terminal or coding agent, with the CLI. One sign-in for both.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/tools' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/tools',
    siteName: 'liveworkspace',
    type: 'website',
  },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
};

const CLI_HELP = '/help/developers/cli/';

const EXTENSION_FEATURES: { title: string; text: string }[] = [
  {
    title: 'Search from any tab',
    text: 'Press Alt L on any page to find a plan, diagram or doc, then open it, put a link to it where you were typing, or copy it.',
  },
  {
    title: 'Capture what you’re reading',
    text: 'Drag over part of a page, mark it up, blur anything private, and send it to a card, a knowledgebase page, a design or a diagram, with its link.',
  },
  {
    title: 'A side panel that follows you',
    text: 'Beside your own work it shows what’s waiting for you there and who changed what. Beside anything else, your pinned and latest work, ready to drop things onto.',
  },
  {
    title: 'Share with a right-click',
    text: 'Right-click any item for a view or edit link, copied and ready to paste to someone. Pin it, open it, or move it to the Trash from the same menu.',
  },
  {
    title: 'Live links everywhere',
    text: 'Links to your work, in email or chat, show who’s in them now. Hover one for its preview and latest change.',
  },
  {
    title: 'Calls beside your tabs',
    text: 'Get told when a call starts in one of your spaces, and join it in a small window while you keep browsing.',
  },
];

const CLI_FEATURES: { title: string; text: string }[] = [
  {
    title: 'Built for coding agents',
    text: 'Coding agents such as Claude Code read a tab as text, change it with edit operations and answer comments. The agent skill teaches them how.',
  },
  {
    title: 'One sign-in, every app',
    text: 'liveworkspace, livediagram, liveplanner, livedocuments, livedesign and liveknowledge commands all use the same sign-in, by browser, device code or API token.',
  },
  {
    title: 'Your work as files',
    text: 'Pull a diagram, plan or design into your repository, review it beside the code, and push back only the tabs that changed.',
  },
  {
    title: 'Scripts and pipelines',
    text: 'JSON output and clear exit codes. Wait for a comment, watch for changes, or export everything you can read, for backups and docs.',
  },
];

export default function ToolsPage() {
  const install = extensionInstallUrl(undefined, PLATFORM_SITE.url);
  return (
    <>
      <Header />
      <div data-platform-ramp="">
        <main>
          <section
            aria-labelledby="tools-title"
            className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-brand-50/80 via-brand-50/30 to-transparent dark:border-slate-800/70 dark:from-brand-500/10 dark:via-brand-500/5"
          >
            <span
              aria-hidden
              className="absolute inset-0 [background-image:radial-gradient(color-mix(in_srgb,var(--color-brand-500)_12%,transparent)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
            />
            <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 pt-14 pb-16 sm:px-6 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:pb-20">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold tracking-wide text-brand-700 uppercase ring-1 ring-brand-100 dark:bg-slate-900 dark:text-brand-300 dark:ring-brand-500/20">
                  Extension and CLI
                </p>
                <h1
                  id="tools-title"
                  className="mt-4 text-4xl font-semibold tracking-tight text-balance text-slate-900 sm:text-5xl dark:text-slate-100"
                >
                  Your work, one step from wherever you are
                </h1>
                <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                  The browser extension puts every liveworkspace app beside the tab you’re on. The
                  CLI brings them to your terminal and your coding agent. Both use the account you
                  already have.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#extension"
                    className={buttonClassName({ size: 'cta', className: 'shadow-sm' })}
                  >
                    <ButtonContent>The Browser Extension</ButtonContent>
                    <ArrowIcon aria-hidden />
                  </a>
                  <a href="#cli" className={buttonClassName({ variant: 'secondary', size: 'cta' })}>
                    <ButtonContent>The CLI</ButtonContent>
                  </a>
                </div>
                <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                  The extension works in Chrome, Brave, Edge and other Chromium browsers. The CLI
                  needs Node 22 or later. Both are free.
                </p>
              </div>
              <div className="flex justify-center lg:justify-end">
                <PopupArt />
              </div>
            </div>
          </section>

          <section
            id="extension"
            aria-labelledby="extension-title"
            className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20"
          >
            <div className="mx-auto max-w-6xl">
              <SectionHead
                id="extension-title"
                eyebrow="Browser extension"
                title="Every app, beside every tab"
                lead="Sign in to liveworkspace in your browser once and the extension is signed in too. Pick a look and whether it takes your new tab when it installs."
              />
              <FeatureGrid features={EXTENSION_FEATURES} />
              <div className="mt-10 flex flex-wrap justify-center gap-3">
                <a
                  href={install}
                  className={buttonClassName({ size: 'cta', className: 'shadow-sm' })}
                >
                  <ButtonContent>Add to Chrome</ButtonContent>
                  <ArrowIcon aria-hidden />
                </a>
                <a
                  href={`${EXTENSION_HELP_PATH}/`}
                  className={buttonClassName({ variant: 'secondary', size: 'cta' })}
                >
                  <ButtonContent>Read the Guide</ButtonContent>
                </a>
              </div>
            </div>
          </section>

          <section
            id="cli"
            aria-labelledby="cli-title"
            className={`scroll-mt-18 px-4 py-16 sm:px-6 sm:py-20 ${BAND_SECTION}`}
          >
            <div className="mx-auto max-w-6xl">
              <SectionHead
                id="cli-title"
                eyebrow="Command line"
                title="Every app, from your terminal"
                lead="One npm package gives you a command for each app. Sign in once in your browser, and you, your scripts and your coding agent can read, build and edit your work."
              />
              <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-2">
                <div className="flex flex-col gap-4">
                  <Step n={1} title="Install it">
                    <CodeSnippet lang="bash" code="npm install -g liveworkspace" />
                  </Step>
                  <Step n={2} title="Sign in once, for every app">
                    <CodeSnippet lang="bash" code="liveworkspace auth login" />
                  </Step>
                  <Step n={3} title="Read and change your work">
                    <CodeSnippet
                      lang="bash"
                      code={
                        'liveplanner project ls sprint\nlivediagram tab view "Shop"\nlivedesign pull "Shop" --to docs --svg'
                      }
                    />
                  </Step>
                </div>
                <div className="flex justify-center">
                  <TerminalArt />
                </div>
              </div>
              <FeatureGrid features={CLI_FEATURES} cards />
              <div className="mt-10 flex flex-wrap justify-center gap-3">
                <a
                  href={CLI_HELP}
                  className={buttonClassName({ size: 'cta', className: 'shadow-sm' })}
                >
                  <ButtonContent>Read the CLI Guide</ButtonContent>
                  <ArrowIcon aria-hidden />
                </a>
                <a href="/ai" className={buttonClassName({ variant: 'secondary', size: 'cta' })}>
                  <ButtonContent>Build with AI</ButtonContent>
                </a>
              </div>
            </div>
          </section>

          <section aria-labelledby="safe-title" className="px-4 py-16 sm:px-6 sm:py-20">
            <div className="mx-auto max-w-3xl text-center">
              <p className={EYEBROW}>Your account</p>
              <h2 id="safe-title" className={BAND_TITLE}>
                They act as you, and only as you
              </h2>
              <p className={BAND_LEAD}>
                The extension uses your sign-in to liveworkspace in that browser and never keeps it
                on disk. It reads a page only when you use it there, or every page only if you turn
                on Live Links. The CLI asks you to approve it, can be read-only, and shows in
                Settings, Developers, API Tokens, where you can revoke it at any time.
              </p>
            </div>
          </section>
        </main>
      </div>
      <Footer />
    </>
  );
}

function SectionHead({
  id,
  eyebrow,
  title,
  lead,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className={EYEBROW}>{eyebrow}</p>
      <h2 id={id} className={BAND_TITLE}>
        {title}
      </h2>
      <p className={BAND_LEAD}>{lead}</p>
    </div>
  );
}

function FeatureGrid({
  features,
  cards = false,
}: {
  features: { title: string; text: string }[];
  cards?: boolean;
}) {
  return (
    <ul
      className={`mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 ${cards ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
    >
      {features.map((f) => (
        <li key={f.title} className={`${BAND_CARD} p-5`}>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{f.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {f.text}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
        <span className="flex size-6 items-center justify-center rounded-full bg-brand-600 text-xs text-white">
          {n}
        </span>
        {title}
      </p>
      {children}
    </div>
  );
}
