import {
  lucideAppWindow,
  lucideBraces,
  lucideChartColumn,
  lucideCircleAlert,
  lucideKey,
  lucideListChecks,
  lucideLock,
  lucideMail,
  lucideSmile,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import type { ReactNode } from 'react';
import { Glyph, lucide } from './featureIcons';

/**
 * Article slug → icon (full <svg>) for the **support** categories (About, Getting Started, Account, Privacy,
 * Developers, Troubleshooting), whose cards render through ArticleCard (@liveworkspace/help-site). Feature landings
 * take theirs from {@link ./featureIcons}. Outline glyphs at h-6 w-6, `currentColor`; a slug missing here falls back
 * to a page glyph.
 */
export const SUPPORT_ARTICLE_ICONS: Record<string, ReactNode> = {
  // A folder with a person on it: a file for each person.
  'what-is-livepeople': (
    <Glyph>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.5 18a3.5 3.5 0 0 1 7 0" />
    </Glyph>
  ),
  // A bulb: why to use it (the same glyph as the other apps' Why articles).
  'why-livepeople': (
    <Glyph>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-4 10.5c.6.55 1 1.4 1 2.5h6c0-1.1.4-1.95 1-2.5A6 6 0 0 0 12 3Z" />
    </Glyph>
  ),
  // A person with a plus: the first one you add.
  'add-your-first-person': (
    <Glyph>
      <path d="M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.5 21a7.5 7.5 0 0 1 12-6M18.5 14v7M15 17.5h7" />
    </Glyph>
  ),
  'set-up-liveworkspace': lucide(lucideListChecks),
  // A figure with its arms out: accessibility.
  accessibility: (
    <Glyph>
      <path d="M12 6a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 12 6zM4 8.5l8 1.5 8-1.5M12 10v5M12 15l-3.5 6M12 15l3.5 6" />
    </Glyph>
  ),
  'records-about-people': lucide(lucideLock),
  // Two sparks: whose AI answers.
  'ai-keys': (
    <Glyph>
      <path d="M10 4l1.6 4.4L16 10l-4.4 1.6L10 16l-1.6-4.4L4 10l4.4-1.6Z" />
      <path d="M17.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z" />
    </Glyph>
  ),
  // A robot’s head: an assistant working for you.
  'people-assistants': (
    <Glyph>
      <path d="M4 8h16v12H4zM12 8V4M9 13h.01M15 13h.01M9.5 17h5" />
    </Glyph>
  ),
  // A terminal with a person in it: livepeople's own commands.
  'livepeople-commands': (
    <Glyph>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="M6 9l2.5 2L6 13M15 11.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM11.5 16.5a3.5 3.5 0 0 1 7 0" />
    </Glyph>
  ),
  // A person with a cross: a file that will not open.
  'person-will-not-open': (
    <Glyph>
      <path d="M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.5 21a7.5 7.5 0 0 1 12-6M16.5 15.5l5 5M21.5 15.5l-5 5" />
    </Glyph>
  ),
  // An envelope with a cross: a summary that did not go.
  'summary-email-not-sent': (
    <Glyph>
      <path d="M21 12V6H3v13h9M3 7l9 6 9-6M16.5 16.5l4.5 4.5M21 16.5L16.5 21" />
    </Glyph>
  ),
  'catchup-not-counting': lucide(lucideCircleAlert),
  // A bell: the nudges.
  'nudges-missing-or-too-many': (
    <Glyph>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4" />
    </Glyph>
  ),
  // ---- Shared with every app ----
  'send-feedback': lucide(lucideSmile),
  // Supported devices: three siblings, told apart by proportion.
  desktop: (
    <Glyph>
      <rect x="2.5" y="4" width="19" height="12" rx="2" />
      <path d="M9 20h6M12 16v4" />
    </Glyph>
  ),
  tablet: (
    <Glyph>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <path d="M12 18.5h.01" />
    </Glyph>
  ),
  mobile: (
    <Glyph>
      <rect x="7.5" y="2.5" width="9" height="19" rx="2" />
      <path d="M10.5 5.5h3" />
      <path d="M12 18.5h.01" />
    </Glyph>
  ),
  // A browser window with a small panel in it: the extension that rides along in every tab.
  'browser-extension': (
    <Glyph>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="M2.5 8.5h19" />
      <rect x="13" y="11.5" width="5.5" height="5.5" rx="1.25" />
      <path d="M6 6.25h.01M8.5 6.25h.01" />
    </Glyph>
  ),
  // A terminal prompt in a window: the CLI every app shares.
  cli: (
    <Glyph>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="M6.5 9.5l3 2.5-3 2.5" />
      <path d="M12 15h5" />
    </Glyph>
  ),
  // Braces around a zero: scripts read the output and the exit code.
  scripting: (
    <Glyph>
      <path d="M8 4H6.5A1.5 1.5 0 0 0 5 5.5V10l-2 2 2 2v4.5A1.5 1.5 0 0 0 6.5 20H8" />
      <path d="M16 4h1.5A1.5 1.5 0 0 1 19 5.5V10l2 2-2 2v4.5a1.5 1.5 0 0 1-1.5 1.5H16" />
      <ellipse cx="12" cy="12" rx="2" ry="3" />
    </Glyph>
  ),
  // A key beside a terminal: signing the CLI in and keeping the token safe.
  'sign-in-profiles-and-privacy': (
    <Glyph>
      <rect x="2.5" y="4" width="13" height="11" rx="2" />
      <path d="M5.5 8l2 1.5-2 1.5" />
      <circle cx="16" cy="16" r="2.5" />
      <path d="M18 17.5l3.5 3.5M20 19.5l1-1" />
    </Glyph>
  ),
  // A terminal with a warning sign: what an error means and how to fix it.
  troubleshooting: (
    <Glyph>
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="M12 8.5l4 7H8z" />
      <path d="M12 11.5v1.5M12 14.5h.01" />
    </Glyph>
  ),
  'who-is-it-for': lucide(lucideUsers),
  'what-is-open-source': (
    <Glyph>
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="8" r="2.2" />
      <path d="M6 8.2v7.6" />
      <path d="M6 13c0-3 12-1.5 12-4.8" />
    </Glyph>
  ),
  'signing-in': (
    <Glyph>
      <path d="M15 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3" />
      <path d="M10 16l4-4-4-4M14 12H3" />
    </Glyph>
  ),
  trash: (
    <Glyph>
      <path d="M4 9h16" />
      <path d="M6 9l1 11a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-11" />
      <path d="M12 18V5M8.5 8.5 12 5l3.5 3.5" />
    </Glyph>
  ),
  // An arrow down into a tray: everything collected into one download.
  'download-all-my-data': (
    <Glyph>
      <path d="M12 3v12M8 11l4 4 4-4" />
      <path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
    </Glyph>
  ),
  'deleting-your-data': (
    <Glyph>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
      <path d="M10 11v6M14 11v6" />
    </Glyph>
  ),
  // A cut gem: the paid tier, one step up from Free.
  pro: (
    <Glyph>
      <path d="M6 4h12l3 5-9 11L3 9Z" />
      <path d="M3 9h18M9.5 4 8 9l4 11 4-11-1.5-5" />
    </Glyph>
  ),
  'api-tokens': (
    <Glyph>
      <path d="M3 7.5A1.5 1.5 0 014.5 6h15A1.5 1.5 0 0121 7.5v2a2.5 2.5 0 000 5v2a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 16.5z" />
      <path d="M7 12h.01M10 12h.01M13 12h.01" />
    </Glyph>
  ),
  'google-drive': (
    <Glyph>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
      <path d="M8 12h8M14 10l2 2-2 2M10 16l-2-2 2-2" />
    </Glyph>
  ),
  'email-notifications': lucide(lucideMail),
  // A phone with a dot on its corner: a notification arriving on the device. `mobile` is the plain phone.
  'phone-notifications': (
    <Glyph>
      <rect x="4" y="3" width="11" height="18" rx="2" />
      <path d="M8 18h3" />
      <circle cx="18.5" cy="6.5" r="2.8" />
    </Glyph>
  ),
  'data-privacy': (
    <Glyph>
      <rect x="4" y="11" width="16" height="9" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </Glyph>
  ),
  'offline-mode': (
    <Glyph>
      <path d="M6.5 17.5a4 4 0 01.3-8 5.5 5.5 0 0110.4 1.4A3.5 3.5 0 0117 17.5z" />
      <path d="M4 20.5L20 4" />
    </Glyph>
  ),
  'what-we-collect': lucide(lucideChartColumn),
  'telemetry-dashboard': (
    <Glyph>
      <path d="M4 4v16h16" />
      <path d="M7.5 15l3.5-4 3 2.5 5-6" />
      <circle cx="19" cy="7.5" r="1.2" />
    </Glyph>
  ),
  'open-source-trust': (
    <Glyph>
      <path d="M12 3l8 3v5.5c0 4.7-3.4 7.8-8 9-4.6-1.2-8-4.3-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </Glyph>
  ),
  'api-overview': lucide(lucideBraces),
  authentication: (
    <Glyph>
      <circle cx="7.5" cy="9.5" r="4" />
      <path d="M10.3 12.3L20 22" />
      <path d="M15.5 17.5l2-2M18 20l2-2" />
    </Glyph>
  ),
  'errors-and-rate-limits': (
    <Glyph>
      <path d="M12 3.5L22 20.5H2z" />
      <path d="M12 10v4.5" />
      <path d="M12 17.5h.01" />
    </Glyph>
  ),
  'repair-this-browser': (
    <Glyph>
      <path d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
      <path d="M3 8h18" />
      <path d="M15.5 14a3.5 3.5 0 1 1-1-2.45" />
      <path d="M15.5 10.5v2h-2" />
    </Glyph>
  ),
  'cannot-sign-in': lucide(lucideKey),
  'browser-compatibility': lucide(lucideAppWindow),
  'report-a-vulnerability': (
    <Glyph>
      <circle cx="10" cy="10" r="6.5" />
      <path d="M15 15l5.5 5.5" />
      <rect x="8" y="8" width="4" height="5" rx="2" />
      <path d="M8 9.5H6.5M12 9.5h1.5M8 12H6.5M12 12h1.5M10 8V7" />
    </Glyph>
  ),
  // A plug: an AI assistant connected.
  'connect-ai-mcp': (
    <Glyph>
      <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4" />
    </Glyph>
  ),
  // Two windows: the AI apps you can connect.
  'ai-clients': (
    <Glyph>
      <path d="M3 5h11v9H3zM10 17h11V8M8.5 9.5h.01M15 21h1" />
    </Glyph>
  ),
};

/** Page glyph: the fallback for any support article without a bespoke icon in {@link SUPPORT_ARTICLE_ICONS}. */
export const SUPPORT_ARTICLE_FALLBACK: ReactNode = (
  <Glyph>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M8.5 13h7M8.5 16.5h7" />
  </Glyph>
);
