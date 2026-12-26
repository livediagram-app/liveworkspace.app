import { describe, expect, it } from 'vitest';
import { isDefaultDesignName, untitledNameForTemplate } from './templates';

// docs/specs/007-editor/new-design-route.md "What `/new` makes": a template picked on a site's first tab names
// it after itself while its name is still a default one.
describe('untitledNameForTemplate', () => {
  it('names a site after its template', () => {
    expect(untitledNameForTemplate('wireframe-portfolio')).toBe('Untitled Portfolio');
    expect(untitledNameForTemplate('wireframe-event-site')).toBe('Untitled Event Site');
    expect(untitledNameForTemplate('blank-wireframe-phone')).toBe('Untitled Phone Page');
    expect(untitledNameForTemplate('blank')).toBe('Untitled site');
  });
});

describe('isDefaultDesignName', () => {
  it("counts every template's untitled name, and the plain and legacy untitled", () => {
    for (const name of [
      'Untitled site',
      'Untitled design',
      'Untitled diagram',
      'Untitled Illustration',
      'Untitled Portfolio',
      'Untitled Online Store',
    ])
      expect(isDefaultDesignName(name)).toBe(true);
  });

  it('never counts a name someone gave it', () => {
    for (const name of [
      'Q3 roadmap',
      'Untitled',
      'untitled portfolio',
      'Untitled Portfolio 2',
      // Cut templates' untitled names are no default any more.
      'Untitled Logo Design',
      '',
    ])
      expect(isDefaultDesignName(name)).toBe(false);
  });
});
