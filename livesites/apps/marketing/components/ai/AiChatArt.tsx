import { lucideCircleCheck, lucideSparkles } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';
import { SiteFrame } from '@/components/site-mock/SiteFrame';
import { BAKERY } from '@/components/site-mock/sites';

const CheckIcon = lucideGlyph(lucideCircleCheck, 14);
const SparklesIcon = lucideGlyph(lucideSparkles, 14);

// The Build with AI hero's picture (docs/specs/019-marketing/build-with-ai.md "The page" 1): an AI chat asking for
// a bakery's home page, the livesites tool call it makes, and the page's Phone layout building itself section by
// section (the ss-* marks in app/hero-scenes/site.css, each playing once at its own --d). Decorative: one accessible
// name on the frame, the parts hidden. The animation is CSS keyframes only, and reduced motion shows the finished
// picture.
export function AiChatArt() {
  return (
    <div
      role="img"
      aria-label="An AI chat asks livesites for a bakery’s home page, and the page builds itself section by section"
      className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white/90 shadow-xl shadow-brand-900/5 backdrop-blur dark:border-slate-700 dark:bg-slate-900/90 dark:shadow-black/30"
    >
      <div
        aria-hidden
        className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-3 dark:border-slate-800"
      >
        <span className="size-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
        <span className="size-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
        <span className="size-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
        <span className="ml-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          Your AI tool
        </span>
      </div>
      <div aria-hidden className="space-y-3 p-4 text-sm">
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-700 px-3.5 py-2 text-white dark:bg-brand-500 dark:text-slate-950">
          Lay out a home page for our bakery, Harbour & Hearth: the loaves, this week’s bakes and
          where to find us.
        </p>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <CheckIcon className="text-emerald-600 dark:text-emerald-400" />
          livesites · Harbour &amp; Hearth
        </p>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 [background-image:radial-gradient(rgb(148_163_184/0.35)_1px,transparent_1px)] [background-size:14px_14px] px-4 pt-5 dark:border-slate-800 dark:bg-slate-950 dark:[background-image:radial-gradient(rgb(71_85_105/0.5)_1px,transparent_1px)]">
          <div className="mx-auto w-40 overflow-hidden rounded-t-xl border-4 border-b-0 border-slate-900 shadow-lg dark:border-slate-600">
            <SiteFrame
              site={BAKERY}
              bp="phone"
              crop={620}
              build={0.3}
              className="block aspect-[402/620] w-full"
            />
          </div>
        </div>
        <p className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
          <SparklesIcon className="mt-0.5 shrink-0 text-brand-700 dark:text-brand-400" />
          <span>
            Done. <span className="font-semibold">Home</span> is laid out at Desktop, Tablet and
            Phone in your livesites account, ready to edit together.
          </span>
        </p>
      </div>
    </div>
  );
}
