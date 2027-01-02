// The files as a browser calls them (liveworkspace/docs/specs/006-media/files.md "The API"), on its own origin. An upload
// goes by XMLHttpRequest, the one way a page hears how much of a body has gone.

import {
  SHARE_CODE_HEADER,
  SHARE_PASSWORD_HEADER,
  type ShareAccess,
} from '@liveworkspace/index-client';
import {
  asDownload,
  FILES_API_PATH,
  type FileMeta,
  type FileSummary,
  type FileTicket,
  type FileUploaded,
} from './wire';

/** A refusal, by its code (wire.ts FILE_REFUSALS, or the index's own), with what its body said; `offline` when nothing
 *  answered. */
export class FileRefused extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: Readonly<Record<string, unknown>>;
  constructor(status: number, code: string, detail: Readonly<Record<string, unknown>> = {}) {
    super(`files: ${status} ${code}`);
    this.name = 'FileRefused';
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

export type FilesClientOptions = {
  getToken: () => string | null | Promise<string | null>;
  baseUrl?: string;
  fetch?: typeof fetch;
  /** For tests. */
  request?: () => XMLHttpRequest;
};

export type UploadAsk = {
  /** Made once for the file and sent with every try, so a try made again is never a second file. */
  id: string;
  file: Blob;
  name: string;
  teamId?: string | null;
  folderId?: string | null;
  onProgress?: (sent: number) => void;
  signal?: AbortSignal;
};

const refusalOf = (status: number, text: string): FileRefused => {
  let body: Record<string, unknown> = {};
  try {
    const read = JSON.parse(text) as unknown;
    if (read && typeof read === 'object') body = read as Record<string, unknown>;
  } catch {
    // No body of ours: a router's own page.
  }
  return new FileRefused(
    status,
    typeof body.error === 'string' ? body.error : 'files_unavailable',
    body,
  );
};

const query = (values: Record<string, string | number | null | undefined>): string => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values))
    if (value !== null && value !== undefined) params.set(name, String(value));
  const text = params.toString();
  return text && `?${text}`;
};

// An address is asked for again this long before it runs out.
const RENEW_MS = 10 * 60 * 1000;

export type FilesClient = ReturnType<typeof createFilesClient>;

export function createFilesClient({
  getToken,
  baseUrl = FILES_API_PATH,
  fetch: doFetch,
  request = () => new XMLHttpRequest(),
}: FilesClientOptions) {
  const at = (id: string, door = '') => `${baseUrl}/${encodeURIComponent(id)}${door}`;
  const addresses = new Map<string, Promise<FileTicket>>();

  async function headers(share?: ShareAccess | null): Promise<Headers> {
    const out = new Headers();
    const token = await getToken();
    if (token) out.set('Authorization', `Bearer ${token}`);
    if (share) {
      out.set(SHARE_CODE_HEADER, share.code);
      if (share.password) out.set(SHARE_PASSWORD_HEADER, share.password);
    }
    return out;
  }

  const send = async (url: string, init: RequestInit): Promise<Response> => {
    let res: Response;
    try {
      res = await (doFetch ?? fetch)(url, init);
    } catch (error) {
      if (init.signal?.aborted) throw error;
      throw new FileRefused(0, 'offline');
    }
    if (!res.ok) throw refusalOf(res.status, await res.text().catch(() => ''));
    return res;
  };

  async function askAddress(id: string, share?: ShareAccess | null): Promise<FileTicket> {
    const res = await send(at(id, '/ticket'), { method: 'POST', headers: await headers(share) });
    return (await res.json()) as FileTicket;
  }

  return {
    /** Sends a file; its item once it is whole. Rejects with a FileRefused, or an AbortError when stopped. */
    async upload({ id, file, name, teamId, folderId, onProgress, signal }: UploadAsk) {
      const sent = await headers();
      signal?.throwIfAborted();
      return new Promise<FileUploaded>((resolve, reject) => {
        const xhr = request();
        xhr.open('PUT', `${at(id)}${query({ name, teamId, folderId })}`);
        sent.forEach((value, key) => xhr.setRequestHeader(key, value));
        // Never the type the file claims: the service looks for itself.
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.upload.onprogress = (e) => onProgress?.(e.loaded);
        xhr.onload = () => {
          if (xhr.status < 200 || xhr.status >= 300)
            return reject(refusalOf(xhr.status, xhr.responseText));
          try {
            resolve(JSON.parse(xhr.responseText) as FileUploaded);
          } catch {
            reject(new FileRefused(xhr.status, 'files_unavailable'));
          }
        };
        xhr.onerror = () => reject(new FileRefused(0, 'offline'));
        xhr.onabort = () => reject(new DOMException('Stopped', 'AbortError'));
        signal?.addEventListener('abort', () => xhr.abort(), { once: true });
        xhr.send(file);
      });
    },

    /** Its thumbnail, and what was measured of it. Either may be missing. */
    async describe(id: string, thumb: Blob | null, meta: FileMeta): Promise<FileSummary> {
      const res = await send(`${at(id, '/thumb')}${query(meta)}`, {
        method: 'PUT',
        headers: await headers(),
        ...(thumb ? { body: thumb } : {}),
      });
      return ((await res.json()) as { file: FileSummary }).file;
    },

    /** An address the browser can read the file at (an <img>, a <video>, pdf.js), kept while it lasts. `again`: the last
     *  one stopped working. */
    async address(id: string, share?: ShareAccess | null, again = false): Promise<FileTicket> {
      const key = `${share?.code ?? ''} ${id}`;
      const held = again ? undefined : await addresses.get(key)?.catch(() => undefined);
      if (held && held.expiresAt - RENEW_MS > Date.now()) return held;
      const asked = askAddress(id, share);
      addresses.set(key, asked);
      asked.catch(() => {
        if (addresses.get(key) === asked) addresses.delete(key);
      });
      return asked;
    },

    /** Saves the original under its name, as the browser saves any download. */
    async download(id: string, share?: ShareAccess | null): Promise<void> {
      const { url } = await this.address(id, share);
      const link = document.createElement('a');
      link.href = asDownload(url);
      link.download = '';
      link.rel = 'noopener';
      document.body.append(link);
      link.click();
      link.remove();
    },

    /** The first `bytes` of a file as text, and whether that is all of it. */
    async text(
      id: string,
      bytes: number,
      options: { share?: ShareAccess | null; signal?: AbortSignal } = {},
    ) {
      const { url } = await this.address(id, options.share);
      const res = await send(url, {
        headers: { Range: `bytes=0-${bytes - 1}` },
        signal: options.signal,
      }).catch((error: unknown) => {
        // A file of no bytes has no first one to give.
        if (error instanceof FileRefused && error.status === 416) return new Response('');
        throw error;
      });
      const whole = Number(res.headers.get('Content-Range')?.split('/')[1] ?? '0');
      const read = new Uint8Array(await res.arrayBuffer());
      const utf16 =
        read[0] === 0xff && read[1] === 0xfe
          ? 'utf-16le'
          : read[0] === 0xfe && read[1] === 0xff
            ? 'utf-16be'
            : 'utf-8';
      return { text: new TextDecoder(utf16).decode(read), cut: whole > read.length };
    },
  };
}
