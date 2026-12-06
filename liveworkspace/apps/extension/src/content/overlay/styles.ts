// The extension's Tailwind sheet made to work inside a shadow root on any page.
// - rem is the PAGE's root size there (a site with `html { font-size: 10px }` would shrink the bar), so every rem
//   becomes px at the 16px Tailwind assumes.
// - Chrome ignores @property inside a shadow root, so Tailwind's registered variables (--tw-shadow, --tw-ring-*,
//   transforms) would start unset and inherit; each gets its initial value on every element instead, in the
//   lowest layer so any utility still wins.

const REM = /(-?\d*\.?\d+)rem\b/g;
const PROPERTY = /@property\s+(--[\w-]+)\s*\{([^}]*)\}/g;
const INITIAL = /initial-value\s*:\s*([^;]+);?/;

export function remToPx(css: string, base = 16): string {
  return css.replace(REM, (_, n: string) => `${Number((Number(n) * base).toFixed(4))}px`);
}

/** The registered properties' initial values as plain declarations on every element of the shadow tree. */
export function propertyFallbacks(css: string): string {
  const declarations: string[] = [];
  for (const [, name, body] of css.matchAll(PROPERTY)) {
    // No initial value means "unset", which a plain `initial` gives without the inheriting.
    const initial = INITIAL.exec(body ?? '')?.[1]?.trim() ?? 'initial';
    declarations.push(`${name}:${initial}`);
  }
  if (!declarations.length) return '';
  return `@layer properties{:host,*,::before,::after,::backdrop{${declarations.join(';')}}}`;
}

export function shadowCss(css: string): string {
  const px = remToPx(css);
  return `${propertyFallbacks(px)}\n${px}`;
}
