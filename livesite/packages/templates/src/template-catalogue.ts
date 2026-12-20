// The template library as the agent front doors list it (docs/specs/015-api/blueprints/cli.md "Catalogue routes"):
// @liveworkspace/template-previews/template-catalogue, bound to this product's templates and categories, the
// editor's hidden onboarding templates left out.
import {
  createAutomationTabTemplates,
  createTemplateCatalogue,
} from '@liveworkspace/template-previews/template-catalogue';
import { TEMPLATE_CATEGORIES, templateCategory } from './template-categories';
import { TEMPLATES } from './templates';
import { siteTemplateCatalogue } from './site/site-catalogue';
import { siteKindAliases } from './site/kind-sites';

export const templateCatalogue = createTemplateCatalogue({
  templates: TEMPLATES.filter((t) => !t.hidden),
  categories: TEMPLATE_CATEGORIES,
  categoryOf: templateCategory,
  blanksDescription: 'An empty page or tab, to start from nothing.',
});

// The templates a rule's Add a Tab from a Template step offers (docs/specs/013-workspace/automations.md "Steps of its
// own"): the site templates, as list_templates lists them (siteTemplateCatalogue), in its order. A rule saved naming
// one of the fork's kinds still reads and runs: the names map also holds each kind, named as the site it makes.
const site = createAutomationTabTemplates(siteTemplateCatalogue);
export const automationTabTemplates = site.automationTabTemplates;
let names: ReadonlyMap<string, string> | null = null;
export const automationTabTemplateNames = (): ReadonlyMap<string, string> =>
  (names ??= new Map([
    ...site.automationTabTemplateNames(),
    ...siteKindAliases().map(
      ([kind, siteId]) => [kind, site.automationTabTemplateNames().get(siteId)!] as const,
    ),
  ]));
export type { AutomationTabTemplate } from '@liveworkspace/template-previews/template-catalogue';
