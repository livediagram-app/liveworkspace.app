import { CodeSnippet } from '@liveworkspace/marketing-site/components/ai/CodeSnippet';
import {
  BAND_CARD,
  BAND_LEAD,
  BAND_SECTION,
  BAND_TITLE,
} from '@liveworkspace/marketing-site/lib/band-classes';
import { EYEBROW } from '@liveworkspace/marketing-site/lib/eyebrow';
import { GlyphDisc } from '@liveworkspace/ui';
import type { ReactNode } from 'react';

// The sections Build with CLI and Web Extension share (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web
// Extension"): a centred head over the section's body, the numbered steps to start, and the grid of what it does.

export type Feature = { title: string; text: string };

/** A step to start: what to do, and the text or the copyable command that does it. */
export type ToolStep = { title: string; text?: string; code?: string };

export function ToolSection({
  id,
  eyebrow,
  title,
  lead,
  band = false,
  narrow = false,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead: ReactNode;
  /** On the grey band, to set it apart from the sections either side. */
  band?: boolean;
  /** A head with no body: the measure of its lead alone. */
  narrow?: boolean;
  children?: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 ${band ? BAND_SECTION : ''}`}
    >
      <div className="mx-auto max-w-6xl">
        <div className={`mx-auto text-center ${narrow ? 'max-w-3xl' : 'max-w-2xl'}`}>
          <p className={EYEBROW}>{eyebrow}</p>
          <h2 id={`${id}-title`} className={BAND_TITLE}>
            {title}
          </h2>
          <p className={BAND_LEAD}>{lead}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

/**
 * Steps in words sit side by side on a wide screen. Steps with commands stack, each its words beside its command, so
 * a command has the width to show whole rather than scroll in a third of the row.
 */
export function StepList({ steps }: { steps: readonly ToolStep[] }) {
  const commands = steps.some((step) => step.code);
  return (
    <ol
      className={`mt-12 grid grid-cols-1 gap-4 ${commands ? 'mx-auto max-w-4xl' : 'lg:grid-cols-3'}`}
    >
      {steps.map((step, i) => (
        <li
          key={step.title}
          className={`${BAND_CARD} flex min-w-0 flex-col gap-3 p-5 ${commands ? 'md:grid md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:items-center md:gap-6' : ''}`}
        >
          <div className="flex min-w-0 flex-col gap-2">
            <p className="flex items-center gap-2.5 text-base font-semibold text-slate-900 dark:text-slate-100">
              <GlyphDisc size={26} className="bg-brand-600 text-xs text-white">
                {i + 1}
              </GlyphDisc>
              {step.title}
            </p>
            {step.text ? (
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {step.text}
              </p>
            ) : null}
          </div>
          {step.code ? (
            <div className="min-w-0">
              <CodeSnippet lang="bash" code={step.code} />
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export function FeatureGrid({
  features,
  columns,
}: {
  features: readonly Feature[];
  columns: 3 | 4;
}) {
  return (
    <ul
      className={`mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 ${columns === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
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

/** The section's buttons, centred under its body. */
export function SectionActions({ children }: { children: ReactNode }) {
  return <div className="mt-10 flex flex-wrap justify-center gap-3">{children}</div>;
}
