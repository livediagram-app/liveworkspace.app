// New design in a workspace frame (docs/specs/013-workspace/workbench-embeds.md "What renders", blueprint "New
// design in place", WB58): never the /new wizard. The wizard's href says where and what (`folder`, `team`,
// `template`); the place the frame shows fills in where it says nothing, a folder view its folder and a team page its
// team. The design is made as /new makes it (lib/new-design-content.ts) and opened in the frame.
import { creationIntentOf } from '@livesites/api-schema';
import { untitledNameForTemplate, type TemplateKind } from '@livesites/templates';
import { apiCreateDesign } from '@/lib/api-client';
import { NEW_DESIGN_THEME_ID, newDesignContent } from '@/lib/new-design-content';
import {
  newDesignKind,
  newDesignSiteTemplate,
  newDesignStartsBlank,
} from '@/lib/new-design-params';
import type { WorkspacePlace } from '@/lib/workbench/workspace-place';

type CreateInPlace = {
  // A folder; `null` the root chosen on purpose; `undefined` no choice, where a default folder may answer.
  folderId: string | null | undefined;
  teamId: string | null;
  // The template the href names; null makes a blank that opens on the editor's start, with the templates.
  templateKind: TemplateKind | null;
  // The site it starts, as /new reads it (new-design-params.ts): a site template's id (a fork kind's mapped one), or
  // the Blank Site. Absent: the tab opens on Start a Site.
  site?: { template: string; name: string } | { blank: true };
};

export function createInPlaceOf(
  href: string,
  origin: string,
  place: WorkspacePlace,
): CreateInPlace {
  const search = new URL(href, origin).searchParams;
  const query = search.toString();
  const templateKind = newDesignKind(query);
  const template = newDesignSiteTemplate(query);
  const what = {
    templateKind,
    ...(template
      ? { site: { template: template.id, name: template.name } }
      : newDesignStartsBlank(query)
        ? { site: { blank: true as const } }
        : {}),
  };
  const folder = search.get('folder');
  const team = search.get('team');
  if (folder || team) return { folderId: folder ?? undefined, teamId: team, ...what };
  if (place.kind === 'explorer' && place.node.kind === 'folder')
    return { folderId: place.node.id, teamId: null, ...what };
  if (place.kind === 'explorer' && place.node.kind === 'team')
    return { folderId: null, teamId: place.node.id, ...what };
  return { folderId: undefined, teamId: null, ...what };
}

// Makes the design and answers its id; throws when the api refuses or cannot be reached.
export async function createDesignInPlace(
  ownerId: string,
  request: CreateInPlace,
): Promise<string> {
  const { templateKind, site } = request;
  const designId = crypto.randomUUID();
  const tabId = crypto.randomUUID();
  const name =
    site && 'template' in site ? site.name : untitledNameForTemplate(site ? 'blank' : templateKind);
  const { tabs, tab } = await newDesignContent({
    templateKind,
    themeId: NEW_DESIGN_THEME_ID,
    tabId,
    ...(site && 'template' in site ? { siteTemplateId: site.template } : {}),
    ...(site && 'blank' in site ? { blankSite: { name } } : {}),
  });
  await apiCreateDesign(ownerId, {
    id: designId,
    name,
    tabs: tabs ?? [tab],
    teamId: request.teamId,
    folderId: request.folderId,
    intent: creationIntentOf(tab),
  });
  return designId;
}
