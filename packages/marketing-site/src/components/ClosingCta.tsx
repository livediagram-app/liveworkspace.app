import type { ReactNode } from 'react';
import { lucideCheck, lucideChevronRight } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';

// The closing call to action (each product's docs/specs/019-marketing/marketing-site.md "Closing CTA"): the band
// every landing page, feature page and template page ends on. On the promises' deep indigo, the canvas's dot grid
// fading down and the app's own colour pooling behind the invitation: an eyebrow, the heading, one line, the white
// pill and its quiet partner, and the three checks. A template page hands in `art`, its picture: the band splits,
// the words on the left and the template on the right, lit by the app colour; on a phone the picture comes first
// and the checks drop out. Without art it is the landing pages' one centred column, as it always was. Below sm,
// either way, the two buttons run the full width, one over the other.

const ChevronIcon = lucideGlyph(lucideChevronRight, 16);
const CheckIcon = lucideGlyph(lucideCheck, 16);

/** The app's colour on the band. Each entry is whole class strings, so Tailwind finds them in this file. */
const TONES = {
  // livediagram: the prism's blue.
  sky: {
    glow: 'bg-[radial-gradient(circle,rgb(37_99_235/0.35),transparent_65%)]',
    eyebrow: 'text-sky-300',
    primary: 'shadow-[0_10px_30px_-10px_rgb(56_189_248/0.6)] hover:bg-sky-100',
    art: 'shadow-[0_30px_80px_-30px_rgb(56_189_248/0.6)]',
  },
  // liveplanner.
  violet: {
    glow: 'bg-[radial-gradient(circle,rgb(124_58_237/0.35),transparent_65%)]',
    eyebrow: 'text-violet-300',
    primary: 'shadow-[0_10px_30px_-10px_rgb(167_139_250/0.6)] hover:bg-violet-100',
    art: 'shadow-[0_30px_80px_-30px_rgb(167_139_250/0.6)]',
  },
  // livedocuments.
  amber: {
    glow: 'bg-[radial-gradient(circle,rgb(217_119_6/0.35),transparent_65%)]',
    eyebrow: 'text-amber-300',
    primary: 'shadow-[0_10px_30px_-10px_rgb(251_191_36/0.6)] hover:bg-amber-100',
    art: 'shadow-[0_30px_80px_-30px_rgb(251_191_36/0.6)]',
  },
  // livedesign.
  rose: {
    glow: 'bg-[radial-gradient(circle,rgb(225_29_72/0.35),transparent_65%)]',
    eyebrow: 'text-rose-300',
    primary: 'shadow-[0_10px_30px_-10px_rgb(251_113_133/0.6)] hover:bg-rose-100',
    art: 'shadow-[0_30px_80px_-30px_rgb(251_113_133/0.6)]',
  },
  // livesites: its brand is cyan.
  cyan: {
    glow: 'bg-[radial-gradient(circle,rgb(8_145_178/0.35),transparent_65%)]',
    eyebrow: 'text-cyan-300',
    primary: 'shadow-[0_10px_30px_-10px_rgb(34_211_238/0.6)] hover:bg-cyan-100',
    art: 'shadow-[0_30px_80px_-30px_rgb(34_211_238/0.6)]',
  },
  // livehuddle.
  emerald: {
    glow: 'bg-[radial-gradient(circle,rgb(16_185_129/0.3),transparent_65%)]',
    eyebrow: 'text-emerald-300',
    primary: 'shadow-[0_10px_30px_-10px_rgb(52_211_153/0.6)] hover:bg-emerald-100',
    art: 'shadow-[0_30px_80px_-30px_rgb(52_211_153/0.6)]',
  },
  // liveknowledge: its brand is lime.
  lime: {
    glow: 'bg-[radial-gradient(circle,rgb(101_163_13/0.35),transparent_65%)]',
    eyebrow: 'text-brand-300',
    primary: 'shadow-[0_10px_30px_-10px_rgb(163_230_53/0.6)] hover:bg-brand-100',
    art: 'shadow-[0_30px_80px_-30px_rgb(163_230_53/0.6)]',
  },
  // livepeople: gold, yellower than livedocuments's amber.
  gold: {
    glow: 'bg-[radial-gradient(circle,rgb(202_138_4/0.35),transparent_65%)]',
    eyebrow: 'text-[#fde047]',
    primary: 'shadow-[0_10px_30px_-10px_rgb(245_197_24/0.6)] hover:bg-[#fdf5c4]',
    art: 'shadow-[0_30px_80px_-30px_rgb(245_197_24/0.6)]',
  },
} as const;

export type ClosingTone = keyof typeof TONES;

/** What a product's closing band says about itself, the same on its landing, feature and template pages. */
export type ClosingBrand = {
  tone: ClosingTone;
  /** The small line over the heading ("Ready when you are"). */
  eyebrow: string;
  /** Three things true today, each a promise the page has already made. */
  checks: readonly string[];
};

export type ClosingLink = { href: string; label: string };

export function ClosingCta({
  id,
  titleId,
  brand,
  title,
  lead,
  primary,
  secondary,
  art,
}: {
  /** The section's id, a link target (`get-started` on the landing page). */
  id: string;
  /** The heading's id, which names the section. */
  titleId: string;
  brand: ClosingBrand;
  title: ReactNode;
  lead: ReactNode;
  primary: ClosingLink;
  secondary: ClosingLink;
  /** The picture beside the words (a template page's template). Decorative: the words say what it is. */
  art?: ReactNode;
}) {
  const tone = TONES[brand.tone];
  const split = art != null;
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className="relative overflow-hidden bg-[#0b1026] text-white"
    >
      {/* The canvas's dot grid, and the app's light pooling behind the invitation (behind the picture, when split). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] bg-[size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />
      <div
        aria-hidden
        className={`pointer-events-none absolute top-1/2 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full ${tone.glow}${split ? ' lg:left-[72%] lg:h-[40rem] lg:w-[40rem]' : ''}`}
      />

      <div
        className={
          split
            ? 'relative mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:gap-14 lg:py-28'
            : 'relative mx-auto max-w-3xl px-6 py-24 text-center sm:py-28'
        }
      >
        <div className={split ? 'text-center lg:text-left' : undefined}>
          <p className={`text-sm font-semibold tracking-[0.14em] uppercase ${tone.eyebrow}`}>
            {brand.eyebrow}
          </p>
          <h2
            id={titleId}
            className="mt-4 text-4xl font-semibold tracking-tight text-balance sm:text-5xl"
          >
            {title}
          </h2>
          <p
            className={`mt-5 text-lg leading-relaxed text-pretty text-slate-300 ${split ? 'mx-auto max-w-lg lg:mx-0 lg:max-w-md' : 'mx-auto max-w-lg'}`}
          >
            {lead}
          </p>
          <div
            className={`mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center${split ? ' lg:justify-start' : ''}`}
          >
            <a
              href={primary.href}
              className={`inline-flex h-12 items-center justify-center gap-1.5 rounded-full bg-white px-6 text-base font-semibold text-[#0b1026] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${tone.primary}`}
            >
              <span className="text-optical-centre">{primary.label}</span>
              <ChevronIcon aria-hidden />
            </a>
            <a
              href={secondary.href}
              className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 px-6 text-base font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span className="text-optical-centre">{secondary.label}</span>
            </a>
          </div>
          <ul
            className={`mt-8 flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-300 ${split ? 'hidden sm:flex lg:justify-start' : 'flex'}`}
          >
            {brand.checks.map((c) => (
              <li key={c} className="flex items-center gap-2">
                <CheckIcon aria-hidden className="text-emerald-400" />
                {c}
              </li>
            ))}
          </ul>
        </div>
        {split ? (
          <div
            aria-hidden
            className="relative -order-1 mx-auto w-full max-w-md lg:order-none lg:max-w-none"
          >
            <div
              className={`-rotate-2 rounded-[1.25rem] border border-white/12 bg-white/[0.06] p-3 ${tone.art}`}
            >
              {art}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
