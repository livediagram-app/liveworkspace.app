'use client';
// Build with AI on the canvas (docs/specs/030-site/site-ai.md "Build with AI's page"): while a new page's sections are
// being written its empty slot shows this card in place of Add Your First Section. A calm skeleton of sections fills
// in one bar after another (all at once and still under reduced motion), with Cancel; a failure says why in the api's
// own words, with Try Again and Dismiss. Either way the page stays as it is until the sections land in one commit.
import { lucideSparkles } from '@liveworkspace/icons/lucide';
import { Button, EmptyState } from '@liveworkspace/ui';
import { lucideGlyph } from '@livesites/ui';
import { retryPageBuild, stopPageBuild, type PageBuild } from './page-build';

const Sparkles = lucideGlyph(lucideSparkles, 18);

/** The skeleton's bars: a section's rough shape each (a wide hero, two columns, three cards, a band). */
const BARS = [
  { id: 'hero', cols: 1, tall: true },
  { id: 'split', cols: 2, tall: false },
  { id: 'cards', cols: 3, tall: false },
  { id: 'band', cols: 1, tall: false },
] as const;

/** Each bar's entrance after the one before it, in ms. */
const STEP_MS = 900;

export function PageBuildCard({ build }: { build: PageBuild }) {
  if (build.status === 'failed')
    return (
      <div data-page-build="failed" role="status">
        <EmptyState
          icon={<Sparkles />}
          title={`${build.title} Was Not Built`}
          description={build.message ?? 'AI could not be reached. Try again.'}
        >
          <div className="flex items-center justify-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => stopPageBuild(build.pageId)}>
              Dismiss
            </Button>
            <Button size="sm" data-page-build-retry="" onClick={() => retryPageBuild(build.pageId)}>
              Try Again
            </Button>
          </div>
        </EmptyState>
      </div>
    );
  return (
    <div data-page-build="building" role="status" aria-live="polite">
      <EmptyState
        icon={<Sparkles />}
        title={`Building ${build.title} from your site…`}
        description="Choosing sections and writing them from your other pages."
      >
        <div className="flex w-[20rem] max-w-full flex-col items-center gap-4">
          <div aria-hidden className="flex w-full flex-col gap-2">
            {BARS.map((bar, i) => (
              <div
                key={bar.id}
                data-page-build-bar=""
                className="animate-fly-up-in [animation-fill-mode:both] motion-reduce:animate-none"
                style={{ animationDelay: `${i * STEP_MS}ms` }}
              >
                <div
                  className={`grid gap-1.5 rounded-lg bg-white p-2 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700 ${
                    bar.cols === 3 ? 'grid-cols-3' : bar.cols === 2 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {Array.from({ length: bar.cols }, (_, c) => (
                    <div
                      key={c}
                      className={`animate-pulse rounded bg-slate-100 motion-reduce:animate-none dark:bg-slate-700/70 ${
                        bar.tall ? 'h-10' : 'h-5'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Button
            variant="secondary"
            size="sm"
            data-page-build-cancel=""
            onClick={() => stopPageBuild(build.pageId)}
          >
            Cancel
          </Button>
        </div>
      </EmptyState>
    </div>
  );
}
