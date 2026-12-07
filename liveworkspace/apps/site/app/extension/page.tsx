import { lucideArrowRight } from '@liveworkspace/icons/lucide';
import {
  EXTENSION_HELP_PATH,
  EXTENSION_STORE_URL,
  extensionHelpUrl,
} from '@liveworkspace/settings-ui/extension-links';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { buttonClassName, ButtonContent, lucideGlyph } from '@liveworkspace/ui';
import type { Metadata } from 'next';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { CliHashRedirect } from '@/components/tool-page/CliHashRedirect';
import { MoreWaysIn } from '@/components/tool-page/MoreWaysIn';
import { PopupArt } from '@/components/tool-page/PopupArt';
import { ToolHero } from '@/components/tool-page/ToolHero';
import {
  FeatureGrid,
  SectionActions,
  StepList,
  ToolSection,
  type Feature,
  type ToolStep,
} from '@/components/tool-page/ToolSections';

// Web Extension (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web Extension"): the browser extension,
// one of the three ways to reach every app from outside its tab, beside Build with AI and Build with CLI. Listed in the
// header's Support menu, the footer and the sitemap. The old `/tools` redirects here, and its `#cli` goes on to `/cli`.

const ArrowIcon = lucideGlyph(lucideArrowRight, 16);

const TITLE = 'Web Extension · liveworkspace';
const DESCRIPTION =
  'Every liveworkspace app beside the tab you’re on: search, capture, share and join calls from Chrome, Brave or Edge, with the sign-in you already have.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/extension' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/extension',
    siteName: 'liveworkspace',
    type: 'website',
  },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
};

const GUIDE = `${EXTENSION_HELP_PATH}/`;

const STEPS: readonly ToolStep[] = [
  {
    title: 'Add it to your browser',
    text: 'Chrome, Brave, Edge or another Chromium browser. Pick a look, and whether it takes your new tab.',
  },
  {
    title: 'Sign in to liveworkspace',
    text: 'Sign in once in that browser, the way you already do, and the extension is signed in too.',
  },
  {
    title: 'Press Alt L on any page',
    text: 'Find a plan, diagram or doc from wherever you are, then open it or put a link to it where you were typing.',
  },
];

const FEATURES: readonly Feature[] = [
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

export default function ExtensionPage() {
  // The store listing once published; until then the help article, with the help centre's trailing slash
  // (its address without one 404s).
  const install = EXTENSION_STORE_URL ?? `${extensionHelpUrl(PLATFORM_SITE.url)}/`;
  return (
    <>
      <CliHashRedirect />
      <Header />
      <div data-platform-ramp="">
        <main>
          <ToolHero
            eyebrow="Web Extension"
            title="Every app, beside every tab"
            lede="The browser extension puts every liveworkspace app one shortcut from the page you’re on. Sign in to liveworkspace in your browser once and the extension is signed in too."
            actions={
              <>
                <a
                  href={install}
                  className={buttonClassName({ size: 'cta', className: 'shadow-sm' })}
                >
                  <ButtonContent>Add to Chrome</ButtonContent>
                  <ArrowIcon aria-hidden />
                </a>
                <a href={GUIDE} className={buttonClassName({ variant: 'secondary', size: 'cta' })}>
                  <ButtonContent>Read the Guide</ButtonContent>
                </a>
              </>
            }
            note="It works in Chrome, Brave, Edge and other Chromium browsers. It’s free."
            art={<PopupArt />}
          />

          <ToolSection
            id="start"
            eyebrow="Get started"
            title="Three steps, then it’s ready"
            lead="No new account and no new password: it uses the liveworkspace sign-in you already have."
          >
            <StepList steps={STEPS} />
          </ToolSection>

          <ToolSection
            id="features"
            eyebrow="What it does"
            title="Your work, one step from wherever you are"
            lead="Find it, capture into it, share it and join its calls, without leaving the tab you’re on."
            band
          >
            <FeatureGrid features={FEATURES} columns={3} />
            <SectionActions>
              <a
                href={install}
                className={buttonClassName({ size: 'cta', className: 'shadow-sm' })}
              >
                <ButtonContent>Add to Chrome</ButtonContent>
                <ArrowIcon aria-hidden />
              </a>
              <a href={GUIDE} className={buttonClassName({ variant: 'secondary', size: 'cta' })}>
                <ButtonContent>Read the Guide</ButtonContent>
              </a>
            </SectionActions>
          </ToolSection>

          <ToolSection
            id="account"
            eyebrow="Your account"
            title="It acts as you, and only as you"
            lead="The extension uses your sign-in to liveworkspace in that browser and never keeps it on disk. It reads a page only when you use it there, or every page only if you turn on Live Links."
            narrow
          />

          <MoreWaysIn current="extension" />
        </main>
      </div>
      <Footer />
    </>
  );
}
