// The template door's file (liveworkspace/docs/specs/004-index/kits.md "The apps' door"; docs/specs/015-api/api.md
// "Internal"): one of livesites's templates as `/new?template=` starts a design, written as a `.livesites` file, which
// the import door's path (internal-file.ts) then reads and makes as the owner's design, with source `template`. A
// site template's id (`saas`) makes one tab already holding that whole site, named after it, as
// `/new?template=<site id>` does (docs/specs/007-editor/new-design-route.md). One of the fork's template kinds
// (`wireframe-website`, `blank-wireframe-browser`) makes the site it maps to, or the Blank Site, the same way
// (docs/specs/030-site/section-library.md "The fork's template kinds"): a kit or Connect File never lands on a
// wireframe tab.
import { designToEnvelopeText } from '@livesites/design';
import { buildTemplateTabs } from '@livesites/templates';
import { siteOfStart, siteStartName, siteStartOf } from '@livesites/templates/site';
import { itemFromTemplate, type TemplateFile, type TemplateInput } from '@liveworkspace/index-app';
import { importDesignFileFor } from './internal-file';
import type { Env } from '../types';

/** A template's design: one tab holding its whole site, named after the site, so it opens on the site. */
export const templateDesignFile: TemplateFile = (template, name) => {
  const start = siteStartOf(template);
  if (!start) return null;
  const tabName = siteStartName(start, name);
  const [tab] = buildTemplateTabs({ id: 'template', name: tabName }, 'blank', () =>
    crypto.randomUUID(),
  );
  const site = siteOfStart(start, name);
  return designToEnvelopeText(
    { id: 'template', name },
    [{ ...tab!, name: tabName, templateChosen: true, site }],
    Date.now(),
  );
};

export const designFromTemplate = (env: Env, input: TemplateInput) =>
  itemFromTemplate(input, templateDesignFile, (file) => importDesignFileFor(env, file, 'template'));
