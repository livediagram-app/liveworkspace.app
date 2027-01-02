// Home's hero backdrop: what tells the apps apart behind the same words, pills, search and tiles
// (liveworkspace/docs/specs/004-index/one-explorer.md "Each app's backdrop, on Home's hero"). It follows the app the
// Explorer is in; in no app, the dots. Static SVG and CSS in the host's brand ramp: no motion, nothing fetched. Which backdrop
// is whose, and the textures' measures, live in hero-theme.ts, which every editor's start header reads too.

import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import type { App } from '@liveworkspace/index-client';
import { APP_BACKDROP, LAYER, type HeroBackdropKind } from './hero-theme';

export { heroHeadingFace } from './hero-theme';

export function heroBackdropOf(app: App, inApp: boolean): HeroBackdropKind {
  return inApp ? APP_BACKDROP[app] : 'dots';
}

/** An app's own drawing, from a chunk of its own: `/explorer` opens in no app, on the dots, so it stays out of the first
 *  load. The dots stand in for the moment it takes. */
export const AppBackdrop = lazyPanel(
  'hero-backdrop',
  () => import('./AppBackdrop').then((m) => m.AppBackdrop),
  { fallback: Dots },
);

export function HeroBackdrop({ kind }: { kind: HeroBackdropKind }) {
  return kind === 'dots' ? <Dots /> : <AppBackdrop kind={kind} />;
}

function Dots() {
  return (
    <div
      aria-hidden
      data-hero-backdrop="dots"
      className={`${LAYER} bg-brand-50/70 bg-[radial-gradient(var(--color-brand-200)_1px,transparent_1px)] bg-[length:22px_22px] dark:bg-slate-900 dark:bg-[radial-gradient(color-mix(in_oklab,var(--color-brand-800)_45%,var(--color-slate-900))_1px,transparent_1px)]`}
    >
      <span className="absolute left-1/2 top-[-260px] hidden h-[520px] w-[900px] -translate-x-1/3 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-brand-600)_30%,transparent),transparent)] dark:block" />
    </div>
  );
}
