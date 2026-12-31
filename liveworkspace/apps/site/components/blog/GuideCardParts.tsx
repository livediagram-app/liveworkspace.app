import type { BrandApp } from '@liveworkspace/brand';
import { AppLogo, brandAppOf } from '@/components/landing/AppLogo';
import { listedApps, type ListedApp } from '@/lib/apps';

// What a guide's card is made of wherever it shows (liveworkspace/docs/specs/010-site/site.md "The Blog"): the blog's
// pages (BlogParts.tsx) and a search's results, which load without the guides themselves.

export function listedApp(app: BrandApp): ListedApp | undefined {
  return listedApps('elsewhere').find((listed) => brandAppOf(listed.id) === app);
}

/** The apps a guide uses, each its logo and name. */
export function AppNames({ apps }: { apps: readonly BrandApp[] }) {
  return (
    // The apps' logos read as words, so an agent's Markdown leaves them out (the guide names its apps in its words).
    <span data-agent-skip="" className="flex flex-wrap gap-x-4 gap-y-1.5">
      {apps.map((app) => {
        const listed = listedApp(app);
        return listed ? <AppLogo key={app} app={listed} size="xs" /> : null;
      })}
    </span>
  );
}

export const CARD =
  'group block overflow-hidden rounded-3xl border border-slate-200 bg-white transition-[border-color,box-shadow] hover:border-slate-300 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:shadow-none';
export const TITLE_HOVER =
  'group-hover:underline group-hover:decoration-slate-300 group-hover:underline-offset-4 dark:group-hover:decoration-slate-600';
