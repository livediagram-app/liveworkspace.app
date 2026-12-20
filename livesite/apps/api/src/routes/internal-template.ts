// The template door's file (liveworkspace/docs/specs/004-index/kits.md "The apps' door"; docs/specs/015-api/api.md
// "Internal"): one of livesite's templates as `/new?template=` starts a design, written as a `.livesite` file, which
// the import door's path (internal-file.ts) then reads and makes as the owner's design, with source `template`. A
// site template's id (`saas`) makes one tab already holding that whole site, named after it, as
// `/new?template=<site id>` does (docs/specs/007-editor/new-design-route.md); a template kind makes every tab it
// makes, the first named by the template.
import { designToEnvelopeText } from '@livesite/design';
import {
  buildTemplateTabs,
  templateKindOf,
  templateTabName,
  templateTitleTabName,
} from '@livesite/templates';
import { buildSiteFromTemplate, siteTemplate } from '@livesite/templates/site';
import { itemFromTemplate, type TemplateFile, type TemplateInput } from '@liveworkspace/index-app';
import { importDesignFileFor } from './internal-file';
import type { Env } from '../types';

/** A site template's design: one tab holding the whole site, named after it, so it opens on the site. */
function siteDesignFile(template: string, name: string): string | null {
  const t = siteTemplate(template);
  if (!t) return null;
  const [tab] = buildTemplateTabs({ id: 'template', name: t.name }, 'blank', () =>
    crypto.randomUUID(),
  );
  const site = buildSiteFromTemplate(t);
  return designToEnvelopeText(
    { id: 'template', name },
    [{ ...tab!, name: t.name, templateChosen: true, site }],
    Date.now(),
  );
}

export const templateDesignFile: TemplateFile = (template, name) => {
  const asSite = siteDesignFile(template, name);
  if (asSite) return asSite;
  const kind = templateKindOf(template);
  if (!kind) return null;
  // Its first tab named as /new names it: the template's own name for it, else the template's title.
  const tabs = buildTemplateTabs(
    { id: 'template', name: templateTabName(undefined, kind) },
    kind,
    () => crypto.randomUUID(),
  );
  if (tabs[0]!.name === 'Tab 1')
    tabs[0] = { ...tabs[0]!, name: templateTitleTabName(kind) ?? 'Tab 1' };
  return designToEnvelopeText({ id: 'template', name }, tabs, Date.now());
};

export const designFromTemplate = (env: Env, input: TemplateInput) =>
  itemFromTemplate(input, templateDesignFile, (file) => importDesignFileFor(env, file, 'template'));
