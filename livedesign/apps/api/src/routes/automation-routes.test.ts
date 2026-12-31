import { describeAutomationRoutes } from '@liveworkspace/api-core/testing/automation-routes-suite';
import { ANA, BEN, DOC, roomWorld } from '../design-room/automations/test-automation-world';

// Who may do what with the item's Automations, in its real room: the shared suite over this app's gates.
describeAutomationRoutes({
  item: 'design',
  app: 'livedesign',
  ANA,
  BEN,
  DOC,
  roomWorld,
  oneTabLevels: ['view', 'edit'],
});
