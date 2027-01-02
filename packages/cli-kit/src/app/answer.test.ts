import { describe, expect, it } from 'vitest';
import { CliError } from '../cli-error';
import { EXIT } from '../exit-codes';
import { fakeIo, type FakeIoOptions } from '../testing/fake-io';
import { isFileAnswer, readAnswer, writeFileAnswer, type FileAnswer } from './answer';

const EVERY_BYTE = Uint8Array.from({ length: 256 }, (_, i) => i);
const typed = (type: string, body: BodyInit = EVERY_BYTE, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': type } });
// A body of bytes carries no content type of its own.
const untyped = (bytes: Uint8Array<ArrayBuffer> | null, status = 200) =>
  new Response(bytes, { status });
const utf8 = (text: string) => new TextEncoder().encode(text);

describe('readAnswer', () => {
  it.each([
    'text/plain',
    'TEXT/CSV; charset=utf-8',
    'application/json',
    'application/problem+json',
    'application/xml',
    'application/atom+xml',
    'image/svg+xml',
    'application/javascript',
    'text/javascript',
  ])('reads %s as text, as res.text() does', async (type) => {
    const body = '\uFEFF{"name":"Zoë"}\r\n';
    expect(await readAnswer(typed(type, body))).toEqual({
      text: await typed(type, body).text(),
      status: 200,
    });
  });

  it.each([
    'image/png',
    'image/jpeg',
    'application/pdf',
    'application/octet-stream',
    'application/zip',
    'application/jsonp-not',
    'font/woff2',
  ])('keeps every byte of %s', async (type) => {
    const answer = await readAnswer(typed(type));
    expect(answer).toEqual({ bytes: EVERY_BYTE, type, status: 200 });
    expect(isFileAnswer(answer)).toBe(true);
  });

  it('drops the parameters of a file type', async () => {
    expect(await readAnswer(typed('Image/PNG; foo=1'))).toMatchObject({ type: 'image/png' });
  });

  it('names no type it cannot safely print', async () => {
    expect(await readAnswer(typed('not a type'))).toMatchObject({ type: null });
  });

  it('with no content type, reads valid UTF-8 as text', async () => {
    expect(await readAnswer(untyped(utf8('héllo')))).toEqual({ text: 'héllo', status: 200 });
  });

  it('with no content type, keeps bytes that are not UTF-8', async () => {
    expect(await readAnswer(untyped(EVERY_BYTE))).toEqual({
      bytes: EVERY_BYTE,
      type: null,
      status: 200,
    });
  });

  it('reads an empty answer with no content type as empty text', async () => {
    expect(await readAnswer(untyped(null, 204))).toEqual({ text: '', status: 204 });
  });

  it('reads an error answer as text whatever its type', async () => {
    const answer = await readAnswer(typed('image/png', 'gone', 404));
    expect(answer).toEqual({ text: 'gone', status: 404 });
    expect(isFileAnswer(answer)).toBe(false);
  });
});

describe('writeFileAnswer', () => {
  const file = (bytes: number, type: string | null = 'image/png'): FileAnswer => ({
    bytes: new Uint8Array(bytes),
    type,
    status: 200,
  });
  const write = async (
    answer: FileAnswer,
    options: FakeIoOptions = {},
    { argv = ['api', 'GET', '/images/1'], json = false } = {},
  ) => {
    const io = fakeIo({ envPrefix: 'LIVETEST' }, options);
    const error = await writeFileAnswer(answer, { io, name: 'livetest', argv, json }).then(
      () => null,
      (err: unknown) => (err as CliError).failure,
    );
    return { io, error };
  };

  it('writes the bytes, with no newline added', async () => {
    const { io, error } = await write({ bytes: EVERY_BYTE, type: null, status: 200 });
    expect(error).toBeNull();
    expect(io.outBytes()).toEqual(EVERY_BYTE);
    expect(io.out()).toBe('');
  });

  it('writes nothing for an empty file', async () => {
    const { io, error } = await write(file(0));
    expect(error).toBeNull();
    expect(io.outBytes()).toHaveLength(0);
  });

  it.each([
    [1, 'image/png, 1 byte'],
    [1023, 'image/png, 1023 bytes'],
    [48 * 1024, 'image/png, 48 KB'],
    [1024 * 1024 * 3.25, 'image/png, 3.3 MB'],
  ])('refuses %d bytes on a terminal, saying how big', async (size, said) => {
    const { io, error } = await write(file(size), { stdoutIsTTY: true });
    expect(error).toEqual({
      exit: EXIT.usage,
      code: 'usage',
      message: `That is a file (${said}), not text`,
      hint: 'livetest api GET /images/1 > file',
    });
    expect(io.outBytes()).toHaveLength(0);
  });

  it('names only the size of a file of no known type', async () => {
    const { error } = await write(file(2, null), { stdoutIsTTY: true });
    expect(error?.message).toBe('That is a file (2 bytes), not text');
  });

  it('hints a command that runs as written: quoted, without the print flags', async () => {
    const argv = [
      '--profile',
      'work',
      'api',
      'GET',
      "/x?a=1&b=it's",
      '--json=text',
      '--json',
      '-q',
    ];
    const { error } = await write(file(2), {}, { argv, json: true });
    expect(error?.hint).toBe(`livetest --profile work api GET '/x?a=1&b=it'\\''s' > file`);
    expect(error?.message).toContain('so --json cannot print it');
  });
});
