import {
  lucideArrowRight,
  lucidePuzzle,
  lucideSparkles,
  lucideSquareTerminal,
} from '@liveworkspace/icons/lucide';
import { BAND_CARD, BAND_CONTROL_HOVER } from '@liveworkspace/marketing-site/lib/band-classes';
import { lucideGlyph } from '@liveworkspace/ui';
import { ToolSection } from './ToolSections';

// More Ways In (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web Extension"): the end of Build with CLI
// and Web Extension, two cards to the other two of the three ways to reach every app from outside its tab, so a reader
// on the wrong one is one click from the right one. Each card's id is its page's name, so the old `/tools#cli`, kept as
// `/extension#cli` by the redirect, lands on the CLI's card where script is off.

export type WayIn = 'ai' | 'cli' | 'extension';

const ArrowIcon = lucideGlyph(lucideArrowRight, 16);

export const WAYS_IN: readonly {
  way: WayIn;
  href: string;
  title: string;
  text: string;
  Icon: ReturnType<typeof lucideGlyph>;
}[] = [
  {
    way: 'ai',
    href: '/ai',
    title: 'Build with AI',
    text: 'Connect Claude, ChatGPT, Cursor or any MCP client once, and ask it for work in every app.',
    Icon: lucideGlyph(lucideSparkles, 20),
  },
  {
    way: 'cli',
    href: '/cli',
    title: 'Build with CLI',
    text: 'A command for each app, for you, your scripts and your coding agent.',
    Icon: lucideGlyph(lucideSquareTerminal, 20),
  },
  {
    way: 'extension',
    href: '/extension',
    title: 'Web Extension',
    text: 'Search, capture and share your work from whatever tab you’re on.',
    Icon: lucideGlyph(lucidePuzzle, 20),
  },
];

/** The other two ways in, from the page for `current`. */
export function MoreWaysIn({ current }: { current: WayIn }) {
  return (
    <ToolSection
      id="more-ways-in"
      eyebrow="More ways in"
      title="Every app, wherever you work"
      lead="The same account and the same work, from your AI tool, your terminal or your browser."
      band
    >
      <ul className="mx-auto mt-12 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2">
        {WAYS_IN.filter((w) => w.way !== current).map(({ way, href, title, text, Icon }) => (
          <li key={way} id={way} className="scroll-mt-24">
            <a
              href={href}
              className={`${BAND_CARD} ${BAND_CONTROL_HOVER} group flex h-full items-start gap-4 p-5`}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/20">
                <Icon aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {title}
                  <ArrowIcon
                    aria-hidden
                    className="text-slate-400 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none dark:text-slate-500"
                  />
                </span>
                <span className="mt-1.5 block text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {text}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </ToolSection>
  );
}
