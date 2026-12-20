import { describe, expect, it } from 'vitest';
import { automationTabTemplateNames, automationTabTemplates } from './index';
import { SITE_TEMPLATES, siteStartOf, siteTemplateCatalogue } from './site';

// The templates Add a Tab from a Template offers (docs/specs/013-workspace/automations.md "Steps of its own"): the
// site templates, as list_templates lists them; the fork's kinds are aliases, never listed.
describe('automationTabTemplates', () => {
  it('lists the site templates and the Blank Site, by id and name, as list_templates does', () => {
    const listed = automationTabTemplates();
    expect(listed.map((t) => t.id)).toEqual(siteTemplateCatalogue().templates.map((t) => t.kind));
    expect(listed.map((t) => t.id)).toEqual([...SITE_TEMPLATES.map((t) => t.id), 'blank']);
    for (const t of listed) expect(siteStartOf(t.id), t.id).not.toBeNull();
    expect(listed.some((t) => t.id.startsWith('wireframe-'))).toBe(false);
    // The same list every time it is asked.
    expect(automationTabTemplates()).toBe(listed);
  });

  it('names a listed id, and an old rule’s fork kind as the site it makes', () => {
    const names = automationTabTemplateNames();
    const [first] = automationTabTemplates();
    expect(names.get(first!.id)).toBe(first!.name);
    expect(names.get('wireframe-online-store')).toBe(names.get('bakery'));
    expect(names.get('blank-wireframe-phone')).toBe('Blank Site');
  });
});
