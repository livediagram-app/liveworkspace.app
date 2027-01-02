// The uploaded files a space's sync copies (liveworkspace/docs/specs/005-drive/drive.md "An uploaded file"): their bytes,
// from the media service, read as the sync reads everything else. Media asks the index each time, with this service's key
// and the space it acts for, so a file moved out of the space or deleted since is refused there.

import { FILES_API_PATH } from '@liveworkspace/files';
import {
  INDEX_APP_HEADER,
  INDEX_DRIVE_TEAM_HEADER,
  INDEX_PERSON_HEADER,
} from '@liveworkspace/index-client';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { setting, type Env } from './env';
import type { SpaceScope } from './mirror/context';

/** A file's bytes as they are read, with their number and type; null when this sync has no such file now. */
export type OpenedFile = { stream: ReadableStream<Uint8Array>; size: number; mimeType: string };
export type UploadedFiles = { open(space: SpaceScope, id: string): Promise<OpenedFile | null> };

const BOUND = 'https://media';

export function createUploadedFiles(
  env: Env,
  doFetch: typeof fetch = (input, init) => fetch(input, init),
): UploadedFiles {
  const binding = env.MEDIA;
  const base = binding ? BOUND : withoutTrailingSlashes(setting(env.MEDIA_URL) ?? '');
  return {
    async open(space, id) {
      if (!base) throw new Error('drive: no media service');
      const url = `${base}${FILES_API_PATH}/${encodeURIComponent(id)}/content`;
      const init = {
        headers: {
          Authorization: `Bearer ${setting(env.INDEX_KEY_DRIVE) ?? ''}`,
          [INDEX_APP_HEADER]: 'drive',
          [INDEX_PERSON_HEADER]: space.adminId,
          [INDEX_DRIVE_TEAM_HEADER]: space.id,
        },
      };
      const res = await (binding ? binding.fetch(url, init) : doFetch(url, init));
      if (!res.ok || !res.body) {
        await res.body?.cancel();
        if (res.ok || res.status === 404 || res.status === 403) return null;
        throw new Error(`drive: file bytes ${res.status}`);
      }
      return {
        stream: res.body,
        size: Number(res.headers.get('Content-Length') ?? '0'),
        mimeType: res.headers.get('Content-Type') ?? 'application/octet-stream',
      };
    },
  };
}
