import { itemBackSuite } from '@liveworkspace/automations/testing/item-back-suite';
import { expect, it } from 'vitest';
import { box, DOC, roomWorld } from './automations/test-automation-world';
import { MAINTENANCE_EVERY_MS } from './document-room-content';

// Its comments and actions, and its pages’ suggested edits, return to its owner's Inbox once it is back, with no edit (Work Tracker 2093).
itemBackSuite({
  item: 'a knowledgebase',
  itemId: DOC,
  world: roomWorld,
  box,
  upkeepMs: MAINTENANCE_EVERY_MS,
  more: ({ world, index, archiveAndBack }) =>
    it('sends its pages’ suggested edits again', async () => {
      world()
        .db.prepare(
          `INSERT INTO suggestions (id, tab, agent, reason, kind, before, after, created_at)
           VALUES ('sg_1', 't2', 'Claude', 'The rota moved.', 'append', '', 'Tuesdays', ?)`,
        )
        .run(Date.now());
      await archiveAndBack();
      expect(
        index()
          .tabs.get('t2')
          ?.suggestions?.map((s) => s.id),
      ).toEqual(['sg_1']);
    }),
});
