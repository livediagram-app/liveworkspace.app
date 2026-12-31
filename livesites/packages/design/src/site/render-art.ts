// What an image draws while it has no picture, and the icons a section may use (docs/specs/030-site/site-model.md
// "Sections and nodes"): inline SVG in the theme's colours (CSS variables), so a template looks made, not grey, and
// follows every theme change. Pure strings; no script.
import { iconPrimsMarkup } from '@liveworkspace/icons';
import {
  lucideArrowRight,
  lucideMap,
  lucideImage,
  lucideCalendar,
  lucideCheck,
  lucideClock,
  lucideCoffee,
  lucideCompass,
  lucideGlobe,
  lucideHeart,
  lucideLeaf,
  lucideLightbulb,
  lucideMail,
  lucideMessageCircle,
  lucidePhone,
  lucidePlay,
  lucideQuote,
  lucideRocket,
  lucideShieldCheck,
  lucideSparkles,
  lucideStar,
  lucideUsers,
  lucideZap,
  lucideChartLine,
  lucideCode,
  lucideLayers,
  lucidePenTool,
  lucideTicket,
  lucideMusic,
  lucideBookOpen,
  lucideWheat,
  lucideWrench,
  lucideHouse,
  lucideScissors,
  lucidePawPrint,
  lucideDumbbell,
  lucideGraduationCap,
  lucideCar,
  lucideUtensils,
  lucideStethoscope,
  lucideFlower2,
  lucideShoppingBag,
  lucideBriefcase,
} from '@liveworkspace/icons/lucide';
import type { IconPrim } from '@liveworkspace/icons';
import type { ArtKind } from './types';

/** The icons a site's `icon` nodes may name, by id. */
export const SITE_ICONS: Readonly<Record<string, readonly IconPrim[]>> = {
  'arrow-right': lucideArrowRight,
  calendar: lucideCalendar,
  check: lucideCheck,
  clock: lucideClock,
  coffee: lucideCoffee,
  compass: lucideCompass,
  globe: lucideGlobe,
  heart: lucideHeart,
  leaf: lucideLeaf,
  lightbulb: lucideLightbulb,
  mail: lucideMail,
  map: lucideMap,
  message: lucideMessageCircle,
  phone: lucidePhone,
  play: lucidePlay,
  quote: lucideQuote,
  rocket: lucideRocket,
  shield: lucideShieldCheck,
  sparkles: lucideSparkles,
  star: lucideStar,
  users: lucideUsers,
  zap: lucideZap,
  chart: lucideChartLine,
  code: lucideCode,
  layers: lucideLayers,
  pen: lucidePenTool,
  ticket: lucideTicket,
  music: lucideMusic,
  book: lucideBookOpen,
  image: lucideImage,
  wheat: lucideWheat,
  // For the trades and services the site templates are for (docs/specs/030-site/site-templates.md).
  wrench: lucideWrench,
  home: lucideHouse,
  scissors: lucideScissors,
  paw: lucidePawPrint,
  dumbbell: lucideDumbbell,
  graduation: lucideGraduationCap,
  car: lucideCar,
  utensils: lucideUtensils,
  stethoscope: lucideStethoscope,
  flower: lucideFlower2,
  bag: lucideShoppingBag,
  briefcase: lucideBriefcase,
};

export const SITE_ICON_IDS = Object.keys(SITE_ICONS);

export function iconSvg(id: string | undefined): string {
  const prims = SITE_ICONS[id ?? ''] ?? SITE_ICONS.sparkles!;
  // Its stroke is the stylesheet's (`.ls-icon>svg`), written once rather than on every icon of the page.
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${iconPrimsMarkup(prims)}</svg>`;
}

const A = 'var(--ls-accent)';
const S = 'var(--ls-surface)';
const T = 'var(--ls-text)';
const M = 'var(--ls-muted)';
const B = 'var(--ls-background)';

/** Simple deterministic numbers from a seed, so one image's art stays the same between renders. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const ART: Readonly<Record<ArtKind, (rand: () => number) => string>> = {
  arches: (r) => {
    const n = 3 + Math.floor(r() * 2);
    const w = 400 / n;
    let out = `<rect width="400" height="300" fill="${S}"/>`;
    for (let i = 0; i < n; i++) {
      const x = i * w + w * 0.12;
      const aw = w * 0.76;
      const fill = i % 2 ? A : T;
      out += `<path d="M${x} 300V${150 - r() * 40}a${aw / 2} ${aw / 2} 0 0 1 ${aw} 0V300Z" fill="${fill}" opacity="${i % 2 ? 1 : 0.85}"/>`;
    }
    return out;
  },
  sun: (r) =>
    `<rect width="400" height="300" fill="${S}"/><circle cx="${200 + (r() - 0.5) * 80}" cy="150" r="96" fill="${A}"/><rect y="200" width="400" height="100" fill="${T}" opacity="0.9"/><rect y="200" width="400" height="6" fill="${B}" opacity="0.4"/>`,
  waves: (r) => {
    let out = `<rect width="400" height="300" fill="${S}"/>`;
    for (let i = 0; i < 5; i++) {
      const y = 90 + i * 42;
      const amp = 14 + r() * 16;
      out += `<path d="M0 ${y}C100 ${y - amp} 120 ${y + amp} 200 ${y}S320 ${y - amp} 400 ${y}V300H0Z" fill="${i % 2 ? A : T}" opacity="${0.25 + i * 0.15}"/>`;
    }
    return out;
  },
  grid: (r) => {
    let out = `<rect width="400" height="300" fill="${S}"/>`;
    for (let x = 0; x < 5; x++)
      for (let y = 0; y < 4; y++) {
        const v = r();
        const fill = v > 0.8 ? A : v > 0.45 ? T : M;
        out += `<rect x="${24 + x * 74}" y="${22 + y * 68}" width="58" height="52" rx="6" fill="${fill}" opacity="${v > 0.45 ? 0.9 : 0.3}"/>`;
      }
    return out;
  },
  blob: (r) => {
    const pts = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      const rad = 90 + r() * 40;
      return [200 + Math.cos(a) * rad * 1.3, 150 + Math.sin(a) * rad];
    });
    const d = pts
      .map((p, i) => {
        const n = pts[(i + 1) % pts.length]!;
        const mx = (p[0]! + n[0]!) / 2;
        const my = (p[1]! + n[1]!) / 2;
        return `${i === 0 ? `M${mx} ${my}` : ''}Q${n[0]} ${n[1]} ${(n[0]! + pts[(i + 2) % pts.length]![0]!) / 2} ${(n[1]! + pts[(i + 2) % pts.length]![1]!) / 2}`;
      })
      .join('');
    return `<rect width="400" height="300" fill="${S}"/><path d="${d}Z" fill="${A}"/><circle cx="${140 + r() * 120}" cy="${110 + r() * 80}" r="34" fill="${T}" opacity="0.85"/>`;
  },
  stripes: (r) => {
    let out = `<rect width="400" height="300" fill="${S}"/>`;
    const tilt = 40 + r() * 60;
    for (let i = -4; i < 12; i++)
      out += `<path d="M${i * 48} 300L${i * 48 + tilt} 0h22L${i * 48 + 22} 300Z" fill="${i % 3 === 0 ? A : T}" opacity="${i % 3 === 0 ? 1 : 0.18}"/>`;
    return out;
  },
  rings: (r) => {
    let out = `<rect width="400" height="300" fill="${T}"/>`;
    const cx = 160 + r() * 80;
    for (let i = 6; i > 0; i--)
      out += `<circle cx="${cx}" cy="150" r="${i * 26}" fill="none" stroke="${i % 2 ? A : S}" stroke-width="10" opacity="${0.35 + i * 0.1}"/>`;
    return out;
  },
  stack: (r) =>
    `<rect width="400" height="300" fill="${S}"/>` +
    [0, 1, 2]
      .map(
        (i) =>
          `<rect x="${90 + i * 26 + r() * 6}" y="${60 + i * 34}" width="200" height="130" rx="10" fill="${i === 2 ? A : T}" opacity="${i === 2 ? 1 : 0.2 + i * 0.25}"/>`,
      )
      .join(''),
  portrait: (r) =>
    `<rect width="400" height="300" fill="${S}"/><circle cx="200" cy="${118 + r() * 8}" r="58" fill="${M}" opacity="0.55"/><path d="M90 300c10-70 60-104 110-104s100 34 110 104Z" fill="${A}" opacity="0.9"/>`,
  plate: (r) =>
    `<rect width="400" height="300" fill="${T}"/><circle cx="200" cy="150" r="118" fill="${S}"/><circle cx="200" cy="150" r="86" fill="${B}"/><circle cx="${176 + r() * 20}" cy="${138 + r() * 12}" r="38" fill="${A}"/><circle cx="232" cy="172" r="20" fill="${M}" opacity="0.7"/>`,
  leaf: (r) =>
    `<rect width="400" height="300" fill="${S}"/><path d="M200 ${40 + r() * 20}C300 80 310 220 200 270C90 220 100 80 200 ${40 + r() * 20}Z" fill="${A}"/><path d="M200 60V270" stroke="${S}" stroke-width="4" opacity="0.6"/>`,
  peaks: (r) =>
    `<rect width="400" height="300" fill="${S}"/><circle cx="${300 - r() * 40}" cy="80" r="30" fill="${A}"/><path d="M0 300L120 ${120 + r() * 30}L200 220L280 ${100 + r() * 30}L400 300Z" fill="${T}" opacity="0.85"/><path d="M0 300L90 230L170 270L260 210L400 300Z" fill="${M}" opacity="0.5"/>`,
};

/** The art as an SVG that covers its box (`preserveAspectRatio` slices it), seeded by the image's id. */
export function artSvg(kind: ArtKind, seed: string): string {
  const draw = ART[kind] ?? ART.blob;
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${draw(seeded(`${kind}:${seed}`))}</svg>`;
}
