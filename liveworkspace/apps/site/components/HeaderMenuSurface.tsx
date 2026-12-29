'use client';

import type { RefObject } from 'react';
import { ITEM, ItemBody, type IconComponent } from '@liveworkspace/account-menu/menu-parts';
import {
  lucideBookOpen,
  lucideBuilding2,
  lucideChartLine,
  lucideCircleHelp,
  lucideColumns2,
  lucideGitFork,
  lucideHeartPulse,
  lucideLayoutGrid,
  lucidePuzzle,
  lucideSparkles,
  lucideSquareTerminal,
  lucideTag,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { PUBLIC_REPO_URL } from '@liveworkspace/sites/security';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { lucideGlyph, useClickOutside, useMenu, type MenuButton } from '@liveworkspace/ui';
import { isCurrent, type HeaderMenuName } from './header-menu-pages';

// A header menu, open (liveworkspace/docs/specs/010-site/site.md "The header"): its rows, each an icon, a name and a
// hint in the account menu's own look, the keys that move through them and the press outside that closes it. Its
// own chunk, fetched as a pointer or focus reaches a menu button (HeaderMenus): the header is on every page, and a
// page that opens no menu carries none of this.

type Row = { href: string; label: string; hint: string; icon: IconComponent };

// Read as the menu is drawn: Pricing is there only where Pro is on in the build (019-subscription "The flag").
const productRows = (): Row[] => [
  {
    href: '/#apps',
    label: 'Our Apps',
    hint: 'Every app, free to use',
    icon: lucideGlyph(lucideLayoutGrid, 16),
  },
  // For a company weighing liveworkspace up (site.md "Organisations"; Work Tracker 1792).
  {
    href: '/organisations',
    label: 'Organisations',
    hint: 'Every team, run in one place',
    icon: lucideGlyph(lucideBuilding2, 16),
  },
  ...(proOn()
    ? [
        {
          href: '/pricing',
          label: 'Pricing',
          hint: 'Free, Pro and Pro for Teams',
          icon: lucideGlyph(lucideTag, 16),
        },
      ]
    : []),
  {
    href: '/compare',
    label: 'Comparison',
    hint: 'How we compare with others',
    icon: lucideGlyph(lucideColumns2, 16),
  },
  {
    href: '/community',
    label: 'Community',
    hint: 'What people make and share',
    icon: lucideGlyph(lucideUsers, 16),
  },
  // Guides that bring people in from search (site.md "The Blog"; Work Tracker 2035).
  {
    href: '/blog',
    label: 'Blog',
    hint: 'Guides you can use today',
    icon: lucideGlyph(lucideBookOpen, 16),
  },
];

const SUPPORT_ROWS: Row[] = [
  {
    href: '/help',
    label: 'Help',
    hint: 'Guides for every app',
    icon: lucideGlyph(lucideCircleHelp, 16),
  },
  {
    href: '/ai',
    label: 'Build with AI',
    hint: 'Connect your AI to every app',
    icon: lucideGlyph(lucideSparkles, 16),
  },
  // The other two ways in from outside a tab, beside Build with AI (site.md "Build with CLI and Web Extension").
  {
    href: '/cli',
    label: 'Build with CLI',
    hint: 'Every app from your terminal',
    icon: lucideGlyph(lucideSquareTerminal, 16),
  },
  {
    href: '/extension',
    label: 'Web Extension',
    hint: 'Every app beside every tab',
    icon: lucideGlyph(lucidePuzzle, 16),
  },
  {
    href: '/status',
    label: 'Status',
    hint: 'Whether everything is up',
    icon: lucideGlyph(lucideHeartPulse, 16),
  },
  {
    href: '/telemetry',
    label: 'Telemetry',
    hint: 'What we count, and why',
    icon: lucideGlyph(lucideChartLine, 16),
  },
  // The one public repository every app is built in (owner, 2026-12-06): another site, so no page of this one.
  {
    href: PUBLIC_REPO_URL,
    label: 'GitHub Repository',
    hint: 'Our open source code',
    icon: lucideGlyph(lucideGitFork, 16),
  },
];

export type HeaderMenuSurfaceProps = {
  menu: HeaderMenuName;
  /** The page being read, for the row that is current. */
  path: string | null;
  /** The menu's button and the box around it and this surface: a press outside the box closes the menu. */
  trigger: HTMLElement | null;
  box: RefObject<HTMLDivElement | null>;
  initialFocus: MenuButton['initialFocus'];
  close: () => void;
};

/**
 * Drawn only while its menu is open. From `sm` it hangs from its button's right edge: both buttons stand at the bar's
 * right, and Support's menu, hung from its left edge, ran 63px off a 1024 or 1280px window. On a phone it spans the
 * screen under the bar.
 */
export function HeaderMenuSurface({
  menu,
  path,
  trigger,
  box,
  initialFocus,
  close,
}: HeaderMenuSurfaceProps) {
  const { attach, surfaceProps } = useMenu({ onClose: close, trigger, initialFocus, label: menu });
  useClickOutside(box, close);
  const rows = menu === 'Product' ? productRows() : SUPPORT_ROWS;
  return (
    <div
      ref={attach}
      {...surfaceProps}
      className="absolute top-full right-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] max-sm:fixed max-sm:inset-x-4 max-sm:top-[4.25rem] max-sm:mt-0 max-sm:w-auto max-sm:max-w-none animate-fade-in rounded-xl border border-(--account-line) bg-(--account-surface) p-1.5 shadow-lg shadow-slate-900/10 motion-reduce:animate-none"
    >
      {rows.map((row) => (
        <a
          key={row.href}
          href={row.href}
          role="menuitem"
          tabIndex={-1}
          aria-current={isCurrent(row.href, path) ? 'page' : undefined}
          onClick={close}
          className={`${ITEM} aria-[current=page]:bg-(--account-hover)`}
        >
          <ItemBody icon={row.icon} label={row.label} hint={row.hint} />
        </a>
      ))}
    </div>
  );
}
