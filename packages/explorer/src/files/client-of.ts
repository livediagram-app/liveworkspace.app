import { createFilesClient, type FilesClient } from '@liveworkspace/files/client';
import type { FilesHost } from './host';

// One client a page for each way of asking, so an address the viewer was given is kept between openings.
const clients = new WeakMap<FilesHost['getToken'], FilesClient>();

export function filesClientOf({ getToken, baseUrl }: FilesHost): FilesClient {
  let client = clients.get(getToken);
  if (!client) clients.set(getToken, (client = createFilesClient({ getToken, baseUrl })));
  return client;
}
