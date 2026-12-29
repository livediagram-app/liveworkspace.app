import { themePreset } from '@livesites/design/site';
import { kindLabel, sectionVariant, siteTemplate } from '@livesites/templates/site';

// What a site template holds, for its page's What's inside (docs/specs/019-marketing/marketing-site.md "Template
// pages"): its theme, then every page it makes with its address and its sections in words, read from the template
// itself so the page can never disagree with what Use this template makes.

export type TemplateInsidePage = { title: string; route: string; sections: string[] };

export type TemplateInside = {
  name: string;
  /** Its theme's name: a preset's ("Warm Craft"), else its own look's ("Copper Night"). */
  theme: string;
  pages: TemplateInsidePage[];
};

export function templateInside(id: string): TemplateInside | null {
  const t = siteTemplate(id);
  if (!t) return null;
  return {
    name: t.name,
    theme:
      typeof t.theme === 'string'
        ? (themePreset(t.theme)?.label ?? 'its own')
        : (t.look ?? 'its own'),
    pages: t.pages
      .filter((p) => !p.hidden)
      .map((p) => ({
        title: p.title,
        route: p.route,
        sections: p.sections.map((s) => {
          const kind = sectionVariant(s.variant)?.kind;
          return kind ? kindLabel(kind) : 'Section';
        }),
      })),
  };
}
