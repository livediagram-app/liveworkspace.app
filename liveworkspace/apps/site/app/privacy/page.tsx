import { lucideGlyph } from '@livediagram/ui';
import {
  lucideChartLine,
  lucideEyeOff,
  lucideHandshake,
  lucideTrash2,
} from '@liveworkspace/icons/lucide';
import type { Metadata } from 'next';
import { LegalPage, type LegalHighlight, type LegalSection } from '@/components/LegalPage';
import { LEGAL_UPDATED } from '@/lib/legal';
import { APP_SECTIONS } from './app-sections';
import { DATA_SECTIONS } from './sections-data';
import { HANDLING_SECTIONS } from './sections-handling';
import { CLOSING_SECTIONS } from './sections-closing';

export const metadata: Metadata = {
  title: 'Privacy Policy · liveworkspace',
  description:
    'What liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livepeople) do, and do not do, with your data.',
  alternates: { canonical: '/privacy' },
  openGraph: {
    title: 'Privacy Policy · liveworkspace',
    description:
      'What liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livepeople) do, and do not do, with your data.',
    url: '/privacy',
    siteName: 'liveworkspace',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Privacy Policy · liveworkspace',
    description:
      'What liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livepeople) do, and do not do, with your data.',
  },
};

const HandshakeIcon = lucideGlyph(lucideHandshake, 20);
const EyeOffIcon = lucideGlyph(lucideEyeOff, 20);
const ChartLineIcon = lucideGlyph(lucideChartLine, 20);
const Trash2Icon = lucideGlyph(lucideTrash2, 20);

const HIGHLIGHTS: LegalHighlight[] = [
  {
    icon: <HandshakeIcon />,
    title: 'Never sold',
    body: 'Your data is never sold, and never used to train AI models.',
  },
  {
    icon: <EyeOffIcon />,
    title: 'No ads or trackers',
    body: 'No advertising, no tracking pixels, no third-party analytics.',
  },
  {
    icon: <ChartLineIcon />,
    title: 'Open numbers',
    body: 'The few anonymous totals we count are public, for anyone to see.',
  },
  {
    icon: <Trash2Icon />,
    title: 'Gone when you say',
    body: 'Delete a document or your whole account yourself, any time.',
  },
];

// The one privacy policy for liveworkspace.app and every app in it (liveworkspace/docs/specs/010-site/site.md
// "Privacy and terms"). Built from the apps' own policies, which said the same things app by app.
// What every app does is said once; what only one app does is in that app's section.
const SECTIONS: LegalSection[] = [
  ...DATA_SECTIONS,
  ...HANDLING_SECTIONS,
  ...CLOSING_SECTIONS,
  ...APP_SECTIONS,
];

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      path="/privacy"
      updated={LEGAL_UPDATED}
      highlights={HIGHLIGHTS}
      sections={SECTIONS}
      intro={
        <p>
          liveworkspace is a family of apps built to need as little of your data as possible. This
          policy covers all of them, and the one account you sign in with. What every app does is
          said once; what only one app does is under <a href="#app-by-app">App by app</a>. It sits
          alongside our <a href="/terms">Terms of Use</a>.
        </p>
      }
    />
  );
}
