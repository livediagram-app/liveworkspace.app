// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFilesClient, FileRefused } from './client';

class FakeXhr {
  static last: FakeXhr;
  upload: { onprogress?: (e: { loaded: number }) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  status = 0;
  responseText = '';
  headers: Record<string, string> = {};
  opened: string[] = [];
  sent: unknown;
  constructor() {
    FakeXhr.last = this;
  }
  open(...args: string[]) {
    this.opened = args;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name.toLowerCase()] = value;
  }
  send(body: unknown) {
    this.sent = body;
  }
  abort() {
    this.onabort?.();
  }
  answers(status: number, body: unknown) {
    this.status = status;
    this.responseText = typeof body === 'string' ? body : JSON.stringify(body);
    this.onload?.();
  }
}

const answers: (Response | Error)[] = [];
const calls: { url: string; init: RequestInit }[] = [];
const client = () =>
  createFilesClient({
    getToken: () => 'tok',
    request: () => new FakeXhr() as unknown as XMLHttpRequest,
    fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      const next = answers.shift();
      if (next instanceof Error) throw next;
      return next ?? Response.json({});
    }) as unknown as typeof fetch,
  });
beforeEach(() => {
  answers.length = 0;
  calls.length = 0;
});
const ticket = (n: number, lasts = 60 * 60_000) =>
  Response.json({ url: `/content?t=${n}`, expiresAt: Date.now() + lasts });
const refusal = (work: Promise<unknown>) =>
  work.then(
    () => null,
    (e: FileRefused) => ({ status: e.status, code: e.code, detail: e.detail }),
  );

describe('an upload', () => {
  const start = async (signal?: AbortSignal) => {
    const sent: number[] = [];
    const work = client().upload({
      id: 'a b',
      file: new Blob(['x']),
      name: 'Ünï&.pdf',
      folderId: 'f1',
      teamId: null,
      onProgress: (n) => sent.push(n),
      signal,
    });
    work.catch(() => {});
    await Promise.resolve();
    await Promise.resolve();
    return { work, sent, xhr: FakeXhr.last };
  };
  it('goes with its name and place, never the type the file claims, and says how much has gone', async () => {
    const { work, sent, xhr } = await start();
    const url = new URL(xhr.opened[1]!, 'https://x');
    expect([xhr.opened[0], url.pathname]).toEqual(['PUT', '/api/previews/files/a%20b']);
    expect(Object.fromEntries(url.searchParams)).toEqual({ name: 'Ünï&.pdf', folderId: 'f1' });
    expect(xhr.headers).toEqual({
      authorization: 'Bearer tok',
      'content-type': 'application/octet-stream',
    });
    xhr.upload.onprogress!({ loaded: 5 });
    xhr.answers(201, { item: { id: 'a' }, renamed: true });
    expect(await work).toEqual({ item: { id: 'a' }, renamed: true });
    expect(sent).toEqual([5]);
  });
  it('is refused in the service’s words, or as unavailable or offline', async () => {
    const full = await start();
    full.xhr.answers(403, { error: 'gallery_full', limit: 9 });
    expect(await refusal(full.work)).toMatchObject({
      status: 403,
      code: 'gallery_full',
      detail: { limit: 9 },
    });
    const page = await start();
    page.xhr.answers(502, '<html>');
    expect(await refusal(page.work)).toMatchObject({ status: 502, code: 'files_unavailable' });
    const odd = await start();
    odd.xhr.answers(200, 'nope');
    expect(await refusal(odd.work)).toMatchObject({ code: 'files_unavailable' });
    const gone = await start();
    gone.xhr.onerror!();
    expect(await refusal(gone.work)).toMatchObject({ status: 0, code: 'offline' });
  });
  it('stops when told to', async () => {
    const stop = new AbortController();
    const { work } = await start(stop.signal);
    stop.abort();
    await expect(work).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('an address', () => {
  it('is asked for once while it lasts, and again near its end, when told, or after a refusal', async () => {
    const c = client();
    answers.push(ticket(1), ticket(2), ticket(3, 60_000), ticket(4));
    expect((await c.address('a')).url).toContain('t=1');
    expect((await c.address('a')).url).toContain('t=1');
    expect((await c.address('a', { code: 'L', password: 'p' })).url).toContain('t=2');
    expect(new Headers(calls[1]!.init.headers).get('x-share-password')).toBe('p');
    expect((await c.address('a', null, true)).url).toContain('t=3');
    expect((await c.address('a')).url).toContain('t=4');
    answers.push(Response.json({ error: 'not_found' }, { status: 404 }), ticket(5));
    expect(await refusal(c.address('b'))).toMatchObject({ status: 404 });
    expect((await c.address('b')).url).toContain('t=5');
  });
  it('that nothing answers is offline', async () => {
    answers.push(new TypeError('failed'));
    expect(await refusal(client().address('a'))).toMatchObject({ code: 'offline' });
  });
});

describe('the rest', () => {
  it('describes a file with its thumbnail, or without one', async () => {
    answers.push(Response.json({ file: { size: 1, group: 'pdf', pages: 2 } }));
    expect(await client().describe('a', null, { pages: 2 })).toMatchObject({ pages: 2 });
    expect(calls[0]).toMatchObject({
      url: '/api/previews/files/a/thumb?pages=2',
      init: { method: 'PUT' },
    });
    expect(calls[0]!.init.body).toBeUndefined();
  });
  it('reads the start of a text, and says whether that is all', async () => {
    const part = (bytes: BodyInit, total: number) =>
      new Response(bytes, { status: 206, headers: { 'content-range': `bytes 0-2/${total}` } });
    answers.push(
      ticket(1),
      part('abc', 9),
      part('abc', 3),
      part(new Uint8Array([0xff, 0xfe, 0x41, 0]), 4),
    );
    const c = client();
    expect(await c.text('a', 3)).toEqual({ text: 'abc', cut: true });
    expect(new Headers(calls[1]!.init.headers).get('range')).toBe('bytes=0-2');
    expect(await c.text('a', 3)).toEqual({ text: 'abc', cut: false });
    expect(await c.text('a', 3)).toEqual({ text: 'A', cut: false });
    answers.push(new Response(null, { status: 416 }));
    expect(await c.text('a', 3)).toEqual({ text: '', cut: false });
    answers.push(new Response(null, { status: 500 }));
    expect(await refusal(c.text('a', 3))).toMatchObject({ status: 500 });
  });
  it('saves a file as a download', async () => {
    const link = { click: vi.fn(), remove: vi.fn() } as unknown as HTMLAnchorElement;
    vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } });
    answers.push(ticket(1));
    await client().download('a');
    expect(link.href).toBe('/content?t=1&download=1');
    expect(link.click).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
