// What a host gives the Explorer so files can be added and opened (one-explorer.md "Files"): who is asking, and, on
// liveworkspace.app, the address a file has of its own. Without it a file is still listed, and its card is a link to it.

import type { Item } from '@liveworkspace/index-client';

export type FilesHost = {
  /** The person's Bearer, as the index client's. Stable: it keys the one client a page has. */
  getToken: () => string | null | Promise<string | null>;
  /** Where files are sent and read; this origin's own path when left out. */
  baseUrl?: string;
  /** Whether an account is asking: files are kept by one, so a guest's Upload Files leads to signing in. Undefined until
   *  known. */
  signedIn: boolean | undefined;
  signInHref?: string | null;
  /** liveworkspace.app's: the file its address names, and how it moves. Left out (an app's panel), the Explorer keeps
   *  which file is open itself and the page's address never changes. */
  address?: FileAddress;
};

export type FileAddress = {
  /** The file the address names, or null. */
  openId: string | null;
  /** That file, where the page read it already (an address opened directly). */
  item?: Item | null;
  /** A file opened: an entry of its own, so Back closes it. */
  open: (id: string) => void;
  /** The next or previous one: in place. */
  move: (id: string) => void;
  close: () => void;
};
