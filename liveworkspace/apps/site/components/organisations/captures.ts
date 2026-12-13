// The Organisations page's captures (liveworkspace/docs/specs/010-site/site.md "Organisations", The captures): real
// screenshots of the Explorer's organisation page, of one seeded organisation (Harbour Studio: six teams, twenty
// people, an allowed domain, join requests waiting, a month of audit rows), each in public/captures/organisations/ as
// `<name>-light.webp` and `<name>-dark.webp`, at these pixel sizes (twice the size they are shown at most).

export const CAPTURES = {
  people: { width: 1400, height: 797 },
  teams: { width: 1400, height: 797 },
  billing: { width: 1400, height: 882 },
  audit: { width: 1400, height: 882 },
  csv: { width: 1400, height: 1206 },
  restrict: { width: 834, height: 904 },
  ai: { width: 834, height: 600 },
} as const satisfies Record<string, { width: number; height: number }>;

export type CaptureName = keyof typeof CAPTURES;
