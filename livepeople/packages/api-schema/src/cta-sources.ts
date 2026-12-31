// The calls to action that lead to /new, so a new person can be counted by the page that brought it
// (livepeople/docs/specs/017-telemetry/telemetry.md).
export const CTA_SOURCES = {
  Home: ['Header', 'HeaderBlank', 'Hero', 'Closing'],
  Feature: ['Header', 'HeaderBlank', 'Hero', 'Closing'],
  Compare: ['Header', 'HeaderBlank', 'Card'],
  Faq: ['Header', 'HeaderBlank', 'Card'],
  Ai: ['Header', 'HeaderBlank'],
  Status: ['Header', 'HeaderBlank'],
  Help: ['Header', 'HeaderBlank'],
} as const satisfies Record<string, readonly string[]>;

export type CtaSurface = keyof typeof CTA_SOURCES;
export type CtaSource = {
  [S in CtaSurface]: `${S}.${(typeof CTA_SOURCES)[S][number]}`;
}[CtaSurface];

const ALL: ReadonlySet<unknown> = new Set(
  Object.entries(CTA_SOURCES).flatMap(([surface, slots]) =>
    slots.map((slot) => `${surface}.${slot}`),
  ),
);
const PARAM = 'via';

export const isCtaSource = (value: unknown): value is CtaSource => ALL.has(value);

/** `href` with where it was pressed, its own query and hash kept. */
export function ctaHref(href: string, source: CtaSource): string {
  const url = new URL(href, 'https://x');
  url.searchParams.set(PARAM, source);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Where a visit to /new came from, or null for anything not on the list. */
export function ctaSourceFromSearch(search: string): CtaSource | null {
  const via = new URLSearchParams(search).get(PARAM);
  return isCtaSource(via) ? via : null;
}
