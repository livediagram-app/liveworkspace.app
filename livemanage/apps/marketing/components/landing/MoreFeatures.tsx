import { TILES } from '@/lib/landing-content';
import { FeatureTiles } from '../FeatureTiles';

export function MoreFeatures() {
  return (
    <section
      aria-labelledby="more-title"
      className="border-t border-slate-200/70 bg-brand-50/60 dark:border-slate-800/70 dark:bg-slate-950"
    >
      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
        <h2
          id="more-title"
          className="mx-auto max-w-2xl text-center text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl dark:text-slate-100"
        >
          And when you need them
        </h2>
        <div className="mt-12">
          <FeatureTiles sections={TILES} level={3} columns={2} />
        </div>
      </div>
    </section>
  );
}
