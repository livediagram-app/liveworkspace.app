// A connected section's Live badge on the canvas (docs/specs/050-connected-content/connected-content.md "On the
// canvas"), the editor's alone: the source app's logo, a green dot and Live, in a pill at the section's top left, as a
// live embed's name row shows its app's logo and Live (liveworkspace/docs/specs/004-index/live-embeds.md "The name
// row"). It is a rule on `[data-live="<app>"]`, so the site's HTML carries only the app's name; the logo is the shared
// Living Prism (@liveworkspace/brand), drawn for the editor's appearance.
import { brandMarkSvg, type BrandApp, type PrismScheme } from '@liveworkspace/brand/svg';
import type { ConnectedSectionKind } from '@livesites/design/site';
import { KIND_APP, updatedWords } from './connected-words';

const APPS = [...new Set(Object.values(KIND_APP))] as BrandApp[];

const PILL: Record<PrismScheme, { text: string; bg: string; ring: string; dot: string }> = {
  light: { text: '#065f46', bg: '#ffffff', ring: 'rgb(15 23 42/.14)', dot: '#10b981' },
  dark: { text: '#6ee7b7', bg: '#0f172a', ring: 'rgb(148 163 184/.32)', dot: '#34d399' },
};

const dataUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const cache = new Map<PrismScheme, string>();

/** The badge's rules for one appearance: the pill, then each source app's logo. */
export function liveBadgeCss(scheme: PrismScheme): string {
  const hit = cache.get(scheme);
  if (hit) return hit;
  const c = PILL[scheme];
  const out = [
    '[data-live]{position:relative}',
    // Logo at 8 px, then the dot at 30 px, then Live from 38 px.
    `[data-live]::before{content:'Live';position:absolute;top:10px;left:10px;z-index:5;height:24px;box-sizing:border-box;padding:3px 10px 3px 38px;border-radius:999px;font:600 12px/18px ui-sans-serif,system-ui,sans-serif;letter-spacing:0;color:${c.text};background:radial-gradient(circle at 31px 50%,${c.dot} 3px,transparent 3.5px) no-repeat,${c.bg};box-shadow:0 0 0 1px ${c.ring},0 1px 2px rgb(15 23 42/.12);pointer-events:none}`,
    ...APPS.map((app) => {
      const mark = dataUri(brandMarkSvg({ app, scheme, idPrefix: `lb-${app}-` }));
      return `[data-live="${app}"]::before{background:${mark} 9px 50%/16px 16px no-repeat,radial-gradient(circle at 31px 50%,${c.dot} 3px,transparent 3.5px) no-repeat,${c.bg}}`;
    }),
  ];
  const css = out.join('\n');
  cache.set(scheme, css);
  return css;
}

/** A connected section whose source changed since the last publish, as the canvas marks it. */
export type UpdatedSection = { sectionId: string; kind: ConnectedSectionKind };

const UPDATED: Record<PrismScheme, { text: string; bg: string; ring: string }> = {
  light: { text: '#92400e', bg: '#fffbeb', ring: 'rgb(217 119 6/.35)' },
  dark: { text: '#fcd34d', bg: '#1c1917', ring: 'rgb(251 191 36/.35)' },
};

/** Beside each changed section's Live badge, on its row, a second pill: "Updated in livedocuments since you published". */
export function updatedBadgeCss(scheme: PrismScheme, updated: readonly UpdatedSection[]): string {
  if (updated.length === 0) return '';
  const c = UPDATED[scheme];
  const sel = (id: string) => `[data-live][data-section="${CSS.escape(id)}"]::after`;
  return [
    `${updated.map((u) => sel(u.sectionId)).join(',')}{position:absolute;top:10px;left:90px;z-index:5;height:24px;max-width:calc(100% - 100px);box-sizing:border-box;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:3px 10px;border-radius:999px;font:500 12px/18px ui-sans-serif,system-ui,sans-serif;letter-spacing:0;color:${c.text};background:${c.bg};box-shadow:0 0 0 1px ${c.ring},0 1px 2px rgb(15 23 42/.12);pointer-events:none}`,
    ...updated.map((u) => `${sel(u.sectionId)}{content:'${updatedWords(u.kind)}'}`),
  ].join('\n');
}
