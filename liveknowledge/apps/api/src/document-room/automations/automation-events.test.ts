import { describeAutomationEvents } from '@liveworkspace/api-core/testing/automation-events-suite';
import { box, world } from './test-automation-world';
import { standingKey } from '@liveworkspace/automations/room';

describeAutomationEvents(world, {
  readsThreads: true,
  versions: true,
  articles: true,
  comments: true,
  agentWrites: (id) => ({ op: 'add', element: box(id) }),
  tabAddedByToken: 'Deploy Bot',
  standingKey: standingKey(),
});
