import { lucideArrowRight } from '@liveworkspace/icons/lucide';
import { buttonClassName, ButtonContent, lucideGlyph } from '@liveworkspace/ui';
import type { Metadata } from 'next';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { MoreWaysIn } from '@/components/tool-page/MoreWaysIn';
import { TerminalArt } from '@/components/tool-page/TerminalArt';
import { ToolHero } from '@/components/tool-page/ToolHero';
import {
  FeatureGrid,
  SectionActions,
  StepList,
  ToolSection,
  type Feature,
  type ToolStep,
} from '@/components/tool-page/ToolSections';

// Build with CLI (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web Extension"): the command line, one
// of the three ways to reach every app from outside its tab, beside Build with AI and Web Extension. Listed in the
// header's Support menu, the footer and the sitemap.

const ArrowIcon = lucideGlyph(lucideArrowRight, 16);

const TITLE = 'Build with CLI · liveworkspace';
const DESCRIPTION =
  'Every liveworkspace app from your terminal, your scripts and your coding agent: one npm package, one sign-in, a command for each app.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/cli' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/cli',
    siteName: 'liveworkspace',
    type: 'website',
  },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
};

const CLI_GUIDE = '/help/developers/cli/';

const STEPS: readonly ToolStep[] = [
  {
    title: 'Install it',
    text: 'One package from npm, with a command for each app.',
    code: 'npm install -g liveworkspace',
  },
  {
    title: 'Sign in once, for every app',
    text: 'Approve it in your browser, or use a device code or an API token.',
    code: 'liveworkspace auth login',
  },
  {
    title: 'Read and change your work',
    text: 'List, view, pull and push, in any app.',
    code: 'liveplanner project ls sprint\nlivediagram tab view "Shop"\nlivedesign pull "Shop" --svg',
  },
];

const FEATURES: readonly Feature[] = [
  {
    title: 'Built for coding agents',
    text: 'Coding agents such as Claude Code read a tab as text, change it with edit operations and answer comments. The agent skill teaches them how.',
  },
  {
    title: 'One sign-in, every app',
    text: 'liveworkspace, livediagram, liveplanner, livedocuments, livedesign, liveknowledge, livesites and livemanage commands all use the same sign-in, by browser, device code or API token.',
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

export default function CliPage() {
  return (
    <>
      <Header />
      <div data-platform-ramp="">
        <main>
          <ToolHero
            eyebrow="Build with CLI"
            title="Every app, from your terminal"
            lede="One npm package gives you a command for each app. Sign in once in your browser, and you, your scripts and your coding agent can read, build and edit your work."
            actions={
              <>
                <a
                  href="#start"
                  className={buttonClassName({ size: 'cta', className: 'shadow-sm' })}
                >
                  <ButtonContent>Get Started</ButtonContent>
                  <ArrowIcon aria-hidden />
                </a>
                <a
                  href={CLI_GUIDE}
                  className={buttonClassName({ variant: 'secondary', size: 'cta' })}
                >
                  <ButtonContent>Read the CLI Guide</ButtonContent>
                </a>
              </>
            }
            note="It needs Node 22 or later, on macOS, Windows or Linux. It’s free."
            art={<TerminalArt />}
          />

          <ToolSection
            id="start"
            eyebrow="Get started"
            title="Three commands to your first change"
            lead="Install it, sign in, and every app you use is a command away."
          >
            <StepList steps={STEPS} />
          </ToolSection>

          <ToolSection
            id="features"
            eyebrow="What it does"
            title="Made for people, scripts and agents"
            lead="The same commands work at your prompt, in a pipeline and in the hands of a coding agent."
            band
          >
            <FeatureGrid features={FEATURES} columns={4} />
            <SectionActions>
              <a
                href={CLI_GUIDE}
                className={buttonClassName({ size: 'cta', className: 'shadow-sm' })}
              >
                <ButtonContent>Read the CLI Guide</ButtonContent>
                <ArrowIcon aria-hidden />
              </a>
            </SectionActions>
          </ToolSection>

          <ToolSection
            id="account"
            eyebrow="Your account"
            title="It acts as you, and only as you"
            lead="The CLI asks you to approve it, can be read-only, and shows in Settings, Developers, API Tokens, where you can revoke it at any time."
            narrow
          />

          <MoreWaysIn current="cli" />
        </main>
      </div>
      <Footer />
    </>
  );
}
