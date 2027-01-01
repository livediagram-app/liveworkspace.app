// The import door (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps"; docs/specs/015-api/api.md "Internal"): a new
// design for `owner` from a `.livedesign` file, the Drive mirror's Import as a copy. The file is read here
// (design-room/design-file.ts readDesignFile: another kind or a malformed tab refused, fresh tab ids with their links
// and the deck's slides re-pointed, the tab and deck caps), the index makes the item as the owner's personal design
// in the folder named (with this app's key, as the owner), and the new design's object writes it.
import {
  accountsTeamReader,
  createTeamAccess,
  importItemAs,
  type ImportInput,
  type ImportResult,
} from '@liveworkspace/index-app';
import { levelAtLeast } from '@liveworkspace/index-client';
import { PHOTO_ADOPT_MAX_IDS } from '@livedesign/photo-engine';
import { accountCredentials } from '../auth/accounts';
import { designRoom } from '../design-client';
import type { DesignCopy } from '../design-room/design-content';
import { readDesignFile, type FilePhotoSource } from '../design-room/design-file';
import { INDEX_APP, indexFor, indexService } from '../index-service';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import type { Env } from '../types';

// `source`: a Drive file's `import`, or a project kit's `template` (internal-template.ts).
export function importDesignFileFor(
  env: Env,
  input: ImportInput,
  source: 'import' | 'template' = 'import',
): Promise<ImportResult> {
  return importItemAs(
    indexFor(env, { kind: 'delegate', personId: input.owner, teams: [] }),
    INDEX_APP,
    input,
    {
      read: (file, newTabId) => readDesignFile(file, { newTabId }),
      tabIds: async (id) => (await designRoom(env, id).outline()).tabs.map((t) => t.id),
      title: (name) => capStoredName(name, null, 'design') || 'Untitled',
      write: async (id, { copy, photoFiles }, name) => {
        const blobs = photoFiles ? await sourcePhotoFiles(env, input.owner, photoFiles) : [];
        await designRoom(env, id).importFile({
          copy: { ...copy, blobs },
          name,
          ownerId: input.owner,
        });
      },
    },
    undefined,
    source,
  );
}

const teamAccess = createTeamAccess();

// The photo and model files the file's pages name, from the design it came from (docs/specs/031-photo/photo-store.md
// "Copies, duplicates and links"): only those a tab of it still holds, and only while the new design's owner may read
// that tab, in a team's space as in their own (their teams asked of accounts now). None is no failure: the design
// lands, and the editor says which pages miss their files.
async function sourcePhotoFiles(
  env: Env,
  owner: string,
  source: FilePhotoSource,
): Promise<DesignCopy['blobs']> {
  const named = source.tabs.reduce((n, t) => n + t.ids.length, 0);
  const blobs: DesignCopy['blobs'] = [];
  try {
    const teams = await teamAccess.teamsOf(
      accountsTeamReader(accountCredentials(env)),
      owner,
      null,
    );
    const caller = {
      kind: 'delegate' as const,
      personId: owner,
      teams: teams.map((t) => t.id),
    };
    const outcome = await indexService.requestGrant(env, caller, source.designId, null);
    const grant = outcome.ok && levelAtLeast(outcome.grant.level, 'view') ? outcome.grant : null;
    for (const { from, to, ids } of grant ? source.tabs : []) {
      if (grant!.tabId !== null && grant!.tabId !== from) continue;
      for (let i = 0; i < ids.length; i += PHOTO_ADOPT_MAX_IDS) {
        const held = await designRoom(env, source.designId).heldBlobs(
          from,
          ids.slice(i, i + PHOTO_ADOPT_MAX_IDS),
        );
        blobs.push(...held.map((b) => ({ ...b, tabId: to })));
      }
    }
  } catch (err) {
    console.error('[photo-blobs] import source unread', { error: String(err) });
  }
  if (blobs.length < named)
    console.warn('[photo-blobs] import without files', { missing: named - blobs.length });
  return blobs;
}
