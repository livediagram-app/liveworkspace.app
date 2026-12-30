import { describe, expect, it } from 'vitest';
import { resolveTemplate } from './template-tab';
import { isTemplateKind, templateKindOf, TEMPLATES } from './templates';

// The retired Browser Wireframe makes its wireframe-page replacement, and Blank Illustration makes Blank Tab.
describe('retired templates', () => {
  it.each([
    ['browser-wireframe', 'wireframe-website'],
    // Blank Illustration was the empty page that asks what it is for: Blank Tab.
    ['blank-illustration', 'blank'],
  ] as const)('%s makes %s', (old, now) => {
    expect(isTemplateKind(old)).toBe(false);
    expect(TEMPLATES.some((t) => (t.kind as string) === old)).toBe(false);
    expect(templateKindOf(old)).toBe(now);
    expect(resolveTemplate(old)).toBe(now);
  });

  it('passes a live kind through and refuses anything else', () => {
    expect(templateKindOf('wireframe-portfolio')).toBe('wireframe-portfolio');
    // Cut with the slide page kind and the infographics, and the logo, photo and 3D model pages (not-in-livesites.md).
    expect(templateKindOf('slide-deck')).toBeNull();
    expect(templateKindOf('logo-design')).toBeNull();
    expect(templateKindOf('photo-edit')).toBeNull();
    expect(templateKindOf('model-keyring')).toBeNull();
    expect(templateKindOf('mobile-wireframe')).toBeNull();
    expect(templateKindOf('event-poster')).toBeNull();
    // livediagram's other templates are no kind here.
    expect(templateKindOf('kanban')).toBeNull();
    expect(templateKindOf('not-a-template')).toBeNull();
    expect(templateKindOf(42)).toBeNull();
    expect(templateKindOf('hasOwnProperty')).toBeNull();
  });
});
