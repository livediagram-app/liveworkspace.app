import { describeAutomationRoutes } from '@liveworkspace/api-core/testing/automation-routes-suite';
import { ANA, BEN, DOC, roomWorld } from '../site-room/automations/test-automation-world';

// Who may do what with the item's Automations, in its real room: the shared suite over this app's gates.
describeAutomationRoutes({
  item: 'site',
  app: 'livesites',
  ANA,
  BEN,
  DOC,
  roomWorld,
  oneTabLevels: ['view', 'edit'],
});
