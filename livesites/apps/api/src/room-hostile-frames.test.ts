import { describeHostileFrames } from '@liveworkspace/api-kit/testing/room-suites';
import { SiteRoom } from './site-room/site-room';

// Frames the room must drop or survive: the suite every product's room runs.
describeHostileFrames({ Room: SiteRoom, item: 'site' });
