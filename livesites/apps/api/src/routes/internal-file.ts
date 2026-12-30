// The import door (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps"; docs/specs/015-api/api.md "Internal"): a new
// design for `owner` from a `.livesites` file, the Drive mirror's Import as a copy. The file is read here
// (site-room/site-file.ts readSiteFile: another kind or a malformed tab refused, fresh tab ids with their links
// and the deck's slides re-pointed, the tab and deck caps), the index makes the item as the owner's personal site
// in the folder named (with this app's key, as the owner), and the new site's object writes it.
import { importItemAs, type ImportInput, type ImportResult } from '@liveworkspace/index-app';
import { siteRoom } from '../site-client';
import { readSiteFile } from '../site-room/site-file';
import { INDEX_APP, indexFor } from '../index-service';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import type { Env } from '../types';

// `source`: a Drive file's `import`, or a project kit's `template` (internal-template.ts).
export function importSiteFileFor(
  env: Env,
  input: ImportInput,
  source: 'import' | 'template' = 'import',
): Promise<ImportResult> {
  return importItemAs(
    indexFor(env, { kind: 'delegate', personId: input.owner, teams: [] }),
    INDEX_APP,
    input,
    {
      read: (file, newTabId) => readSiteFile(file, { newTabId }),
      tabIds: async (id) => (await siteRoom(env, id).outline()).tabs.map((t) => t.id),
      title: (name) => capStoredName(name, null, 'site') || 'Untitled',
      write: (id, content, name) =>
        siteRoom(env, id).importFile({ ...content, name, ownerId: input.owner }),
    },
    undefined,
    source,
  );
}
