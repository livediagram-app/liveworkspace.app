import { describeHostileFrames } from '@liveworkspace/api-kit/testing/room-suites';
import { PlanRoom } from './plan-room/plan-room';

// Frames the room must drop or survive: the suite every product's room runs.
describeHostileFrames({ Room: PlanRoom, item: 'project' });
