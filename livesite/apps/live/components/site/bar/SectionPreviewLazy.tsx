'use client';
// The preview's lazy door (Performance: the renderer it draws with is the canvas's, but the preview's own code and the
// library's stand-in builds wait for the first point at a card).
import { lazy, Suspense } from 'react';
import type { Site } from '@livesite/design/site';

const SectionPreview = lazy(() => import('./SectionPreview'));

export function SectionPreviewLazy({ site, previewKey }: { site: Site; previewKey: string }) {
  return (
    <Suspense
      fallback={
        <div className="px-3 pb-3 pt-2.5">
          <div className="h-40 w-[280px] animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
        </div>
      }
    >
      <SectionPreview site={site} previewKey={previewKey} />
    </Suspense>
  );
}
