// The page's one upload queue, on the host's files client; the code that draws a file's picture comes with the first
// file that needs it.

import { filesClientOf } from '../client-of';
import type { FilesHost } from '../host';
import type { UploadEvent } from './door';
import { createUploadQueue, type UploadQueue } from './queue';

export const makeQueue = (host: FilesHost, tell: (event: UploadEvent) => void): UploadQueue =>
  createUploadQueue({
    client: filesClientOf(host),
    describe: (file, signal) =>
      import('@liveworkspace/file-viewer/describe').then((m) => m.describeFile(file, signal)),
    onAdded: (item) => tell({ item, file: null }),
    onDescribed: (item, file) => tell({ item, file }),
  });
