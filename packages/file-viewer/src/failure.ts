// Why a file isn't shown (liveworkspace/docs/specs/006-media/file-viewer.md "When it can't be shown").

import { FileRefused } from '@liveworkspace/files/client';

export type Failure =
  /** The browser can't show it, or it is damaged. */
  | 'broken'
  /** A PDF with a password. */
  | 'locked'
  /** Nothing answered: trying again may work. */
  | 'offline'
  /** Deleted, or no longer the reader's to open. */
  | 'gone';

/** What an answer's status says of the file it refused. */
export function failureOfStatus(status: number): Failure {
  if (status === 0 || status === 408 || status === 429 || status >= 500) return 'offline';
  if (status === 401 || status === 403 || status === 404 || status === 410) return 'gone';
  return 'broken';
}

export const failureOf = (error: unknown): Failure =>
  error instanceof FileRefused ? failureOfStatus(error.status) : 'broken';

const warned = new Set<string>();
/** One line for each file that isn't shown: its id and why, never its name or its address. */
export function warnFailed(id: string, why: Failure): void {
  const key = `${id} ${why}`;
  if (warned.has(key)) return;
  warned.add(key);
  console.warn('[file-viewer] file not shown', id, why);
}
