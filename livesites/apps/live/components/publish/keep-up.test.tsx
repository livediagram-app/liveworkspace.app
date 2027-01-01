// @vitest-environment jsdom
// docs/specs/040-publishing/publishing.md "An open editor keeps up": two editors of one site, each with a store of its
// own as two browsers have, over one api and the room's word between them.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { liveStatus } from './publish-testing';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

// What the api holds: the saved site's changes since the build that is live.
let served: PublishStatus;
let reads = 0;
// Held answers, let go in the test's order.
let hold: ((answer: () => void) => void) | null = null;
beforeEach(() => {
  reads = 0;
  hold = null;
  served = liveStatus({ changes: 1 });
  vi.stubGlobal('fetch', async () => {
    reads += 1;
    const body = JSON.stringify(served);
    if (hold) await new Promise<void>((done) => hold!(done));
    return new Response(body, { status: 200 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function editor(name: string) {
  vi.resetModules();
  const { PublishHost } = await import('./PublishHost');
  const { PublishPill } = await import('./PublishPill');
  const store = await import('./publish-store');
  const signal = await import('./publish-signal');
  let unsaved = false;
  const host = (edits: number) => (
    <section aria-label={name}>
      <PublishPill />
      <PublishHost
        siteId="site-1"
        ownerId={name}
        shareCode={null}
        editor
        siteName="Harbour"
        editsVersion={edits}
        hasUnsavedChanges={() => unsaved}
        onUpgrade={() => {}}
      />
    </section>
  );
  const { rerender } = render(host(0));
  await act(async () => {});
  return {
    store,
    hear: (rules = false) => signal.emitPublishChanged({ rules }),
    edit: (n: number, saved: boolean) => {
      unsaved = !saved;
      rerender(host(n));
    },
    changes: () => store.getPublishState().status?.changes,
  };
}
const pill = (name: string) =>
  screen.getByRole('region', { name }).querySelector('[data-publish-pill]')!;

describe('two editors open', () => {
  it('both say a rule’s publish at once, with no poll', async () => {
    const [ana, ben] = [await editor('Ana'), await editor('Ben')];
    for (const name of ['Ana', 'Ben'])
      expect(pill(name).getAttribute('data-publish-tone')).toBe('pending');
    const before = reads;
    served = liveStatus({ changes: 0 });
    await act(async () => {
      ana.hear();
      ben.hear();
    });
    for (const name of ['Ana', 'Ben'])
      expect(pill(name).getAttribute('data-publish-tone')).toBe('live');
    expect(reads).toBe(before + 2);
  });

  it('counts what one of them changed since', async () => {
    const [ana, ben] = [await editor('Ana'), await editor('Ben')];
    // Ben's change since is saved: the api counts it for both.
    served = liveStatus({ changes: 1 });
    await act(async () => {
      ana.hear();
      ben.hear();
    });
    expect([ana.changes(), ben.changes()]).toEqual([1, 1]);
    // Ana's lands after: her own editor counts again once it is saved.
    vi.useFakeTimers();
    ana.edit(1, false);
    served = liveStatus({ changes: 2 });
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(ana.changes()).toBe(1);
    ana.edit(1, true);
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(ana.changes()).toBe(2);
    vi.useRealTimers();
  });

  it('never lets a read begun before the publish land over it', async () => {
    const ana = await editor('Ana');
    const answers: (() => void)[] = [];
    hold = (answer) => void answers.push(answer);
    void ana.store.refreshPublishStatus();
    served = liveStatus({ changes: 0 });
    ana.hear();
    await act(async () => {});
    expect(answers).toHaveLength(2);
    await act(async () => answers[1]!());
    await act(async () => answers[0]!());
    expect(ana.changes()).toBe(0);
  });
});
