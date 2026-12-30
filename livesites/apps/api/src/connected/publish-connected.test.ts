// A publish's read of connected content (connected-content.md "Publishing"): the new kinds' names in a stopped
// publish, a deck's notes read only for Featured, and a card's pictures among the site's pictures.
import { describe, expect, it } from 'vitest';
import { fixtureReader, ReadFailure, type ConnectedReader } from '@liveworkspace/connected-content';
import type { Site } from '@livesites/design/site';
import { readConnected } from './publish-connected';

const section = (id: string, kind: string, source: Record<string, unknown>) => ({
  id,
  pageId: 'home',
  kind,
  root: { id: `${id}-root`, type: 'section', props: {}, children: [] },
  source: { kind, name: 'Source', ...source },
});

const site = (...sections: ReturnType<typeof section>[]) =>
  ({ pages: [{ id: 'home', route: '/', title: 'Home' }], sections }) as unknown as Site;

describe('readConnected', () => {
  it('reads cards with their pictures, and a deck with notes only for Featured', async () => {
    const read = await readConnected(
      site(
        section('c', 'cards', {
          app: 'liveplanner',
          itemId: 'plan_menu',
          sort: 'board',
          count: 0,
          show: 'menu',
        }),
        section('d', 'deck', { app: 'livedocuments', itemId: 'deck_launch', show: 'grid' }),
        section('f', 'deck', { app: 'livedocuments', itemId: 'deck_launch', show: 'featured' }),
      ),
      fixtureReader(),
    );
    expect(read.problems).toEqual([]);
    expect(read.pictures).toContain('/api/images/fx_rye?p=plan_menu');
    expect(JSON.stringify(read.content.d)).not.toContain('notes');
    expect(JSON.stringify(read.content.f)).toContain('notes');
  });

  it('names the kind of a section it could not read', async () => {
    const failing: ConnectedReader = {
      ...fixtureReader(),
      read: async () => {
        throw new ReadFailure('no_access', "You can't open this diagram any more.");
      },
    };
    const read = await readConnected(
      site(
        section('g', 'diagram', { app: 'livediagram', itemId: 'dg', tabs: ['t'], show: 'full' }),
      ),
      failing,
    );
    expect(read.problems[0]!.message).toBe(
      "The Diagrams section on the home page couldn't read Source. You can't open this diagram any more. Open it, or disconnect the section.",
    );
  });
});
