import { describe, expect, it } from 'vitest';
import type { PublishEvent } from '@livesites/api-schema/publish';
import { readPublishEvents, refusalOf } from './publish-client';

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
}

describe('readPublishEvents', () => {
  it('reads lines split anywhere across chunks', async () => {
    const seen: PublishEvent[] = [];
    const last = await readPublishEvents(
      streamOf([
        '{"type":"step","step":"snapshot","detail":""}\n{"type":"st',
        'ep","step":"build","detail":"7 pages built"}\n',
        '{"type":"failed","error":"checks_failed","message":"Fix these","problems":[]}',
      ]),
      (e) => seen.push(e),
    );
    expect(seen.map((e) => e.type)).toEqual(['step', 'step', 'failed']);
    expect(seen[1]).toEqual({ type: 'step', step: 'build', detail: '7 pages built' });
    expect(last?.type).toBe('failed');
  });

  it('skips a line that does not parse, and answers null with no ending', async () => {
    const seen: PublishEvent[] = [];
    const last = await readPublishEvents(
      streamOf(['not json\n', '{"type":"step","step":"upload","detail":""}\n']),
      (e) => seen.push(e),
    );
    expect(seen).toHaveLength(1);
    expect(last).toBeNull();
  });
});

describe('refusalOf', () => {
  it("keeps the server's refusal", () => {
    expect(
      refusalOf(409, { error: 'name_taken', message: 'That address is taken.', reason: 'taken' }),
    ).toEqual({ error: 'name_taken', message: 'That address is taken.', reason: 'taken' });
  });
  it('makes one from the status when the body says nothing useful', () => {
    expect(refusalOf(401, null).error).toBe('sign_in_required');
    expect(refusalOf(403, { error: 'nope' }).error).toBe('forbidden');
    expect(refusalOf(429, 'x').error).toBe('publish_limited');
    expect(refusalOf(500, {}).error).toBe('publish_failed');
  });
});
