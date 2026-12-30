import { describe, expect, it } from 'vitest';
import { templateKindOf, TEMPLATE_KINDS } from './templates';

describe('templateKindOf', () => {
  it.each([
    ['browser-wireframe', 'wireframe-website'],
    ['blank-illustration', 'blank'],
  ] as const)('reads the retired %s as %s', (old, now) => {
    expect(TEMPLATE_KINDS.some((k) => (k as string) === old)).toBe(false);
    expect(templateKindOf(old)).toBe(now);
  });

  it('passes a kind through and refuses anything else', () => {
    for (const kind of TEMPLATE_KINDS) expect(templateKindOf(kind)).toBe(kind);
    // Cut with the slide page kind, the infographics and the logo, photo and 3D model pages (not-in-livesites.md).
    for (const cut of ['slide-deck', 'logo-design', 'photo-edit', 'model-keyring', 'event-poster'])
      expect(templateKindOf(cut), cut).toBeNull();
    for (const other of ['kanban', 'not-a-template', '', 42, null, 'hasOwnProperty'])
      expect(templateKindOf(other)).toBeNull();
  });
});
