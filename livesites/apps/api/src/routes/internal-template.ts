// The template door's file (liveworkspace/docs/specs/004-index/kits.md "The apps' door"; docs/specs/015-api/api.md
// "Internal"): one of livesites's templates as `/new?template=` starts a site, written as a `.livesites` file, which
// the import door's path (internal-file.ts) then reads and makes as the owner's design, with source `template`. A
// site template's id (`saas`) makes one tab already holding that whole site, named after it, as
// `/new?template=<site id>` does (docs/specs/007-editor/new-site-route.md). One of the fork's template kinds
// (`wireframe-website`, `blank-wireframe-browser`) makes the site it maps to, or the Blank Site, the same way
// (docs/specs/030-site/section-library.md "The fork's template kinds"): a kit or Connect File never lands on a
// wireframe tab.
import { siteToEnvelopeText } from '@livesites/design';
import { buildTemplateTabs } from '@livesites/templates';
import {
  connectKitSources,
  siteOfStart,
  siteStartName,
  siteStartOf,
} from '@livesites/templates/site';
import { itemFromTemplate, type TemplateFile, type TemplateInput } from '@liveworkspace/index-app';
import { importSiteFileFor } from './internal-file';
import type { Env } from '../types';

/** A template's design: one tab holding its whole site, named after the site, so it opens on the site. A kit's
 *  `connect` connects the site's sections to the kit's other parts (kits.md "Links between parts"). */
export const templateSiteFile: TemplateFile = (template, name, options) => {
  const start = siteStartOf(template);
  if (!start) return null;
  const tabName = siteStartName(start, name);
  const [tab] = buildTemplateTabs({ id: 'template', name: tabName }, 'blank', () =>
    crypto.randomUUID(),
  );
  const built = siteOfStart(start, name);
  const site = options?.connect?.length ? connectKitSources(built, options.connect) : built;
  return siteToEnvelopeText(
    { id: 'template', name },
    [{ ...tab!, name: tabName, templateChosen: true, site }],
    Date.now(),
  );
};

export const siteFromTemplate = (env: Env, input: TemplateInput) =>
  itemFromTemplate(input, templateSiteFile, (file) => importSiteFileFor(env, file, 'template'));
