// The media service's answer as an app reads it (liveworkspace/docs/specs/006-media/media.md "The API"): JSON is the
// service's own; anything else is a 502 media_unreadable, never the caller's input refused (Work Tracker 1632).
import { describe, expect, it } from 'vitest';
import { MEDIA_UNREADABLE_SAMPLE_CHARS, readMediaAnswer } from './answer';

describe('readMediaAnswer', () => {
  it('reads a success as its JSON', async () => {
    expect(await readMediaAnswer(Response.json({ images: [] }))).toEqual({
      ok: true,
      value: { images: [] },
    });
  });

  it('passes the service’s own refusal on as it came', async () => {
    const res = Response.json({ error: 'unsupported_type', acceptedTypes: [] }, { status: 415 });
    expect(await readMediaAnswer(res)).toEqual({
      ok: false,
      status: 415,
      body: { error: 'unsupported_type', acceptedTypes: [] },
    });
  });

  it('makes a 4xx that is not JSON a 502 naming its status, type and first characters', async () => {
    const page = `<html>${'x'.repeat(400)}</html>`;
    const res = new Response(page, { status: 400, headers: { 'Content-Type': 'text/html' } });
    const out = await readMediaAnswer(res);
    expect(out).toEqual({
      ok: false,
      status: 502,
      body: {
        error: 'media_unreadable',
        status: 400,
        contentType: 'text/html',
        sample: page.slice(0, MEDIA_UNREADABLE_SAMPLE_CHARS),
      },
    });
  });

  it('makes an empty body, a refusal naming no error, and a success that is not JSON 502s too', async () => {
    const empty = await readMediaAnswer(new Response(null, { status: 409 }));
    expect(empty).toMatchObject({
      status: 502,
      body: { error: 'media_unreadable', status: 409, sample: '' },
    });
    const unnamed = await readMediaAnswer(Response.json({ message: 'no' }, { status: 400 }));
    expect(unnamed).toMatchObject({
      status: 502,
      body: { error: 'media_unreadable', status: 400, contentType: 'application/json' },
    });
    const notJson = await readMediaAnswer(new Response('OK', { status: 200 }));
    expect(notJson).toMatchObject({
      ok: false,
      status: 502,
      body: { error: 'media_unreadable', status: 200, contentType: 'text/plain;charset=UTF-8' },
    });
  });

  it('reads a body that fails mid-stream as unreadable, never throwing', async () => {
    const broken = new ReadableStream({
      start(c) {
        c.error(new Error('reset'));
      },
    });
    const out = await readMediaAnswer(new Response(broken, { status: 400 }));
    expect(out).toMatchObject({ ok: false, status: 502, body: { status: 400, sample: '' } });
  });

  it('keeps a 5xx page at its own status, still named media_unreadable', async () => {
    const out = await readMediaAnswer(new Response('down', { status: 503 }));
    expect(out).toMatchObject({
      ok: false,
      status: 503,
      body: { error: 'media_unreadable', status: 503, sample: 'down' },
    });
  });
});
