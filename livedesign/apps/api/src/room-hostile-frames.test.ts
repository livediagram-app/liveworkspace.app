import { describeHostileFrames } from '@liveworkspace/api-kit/testing/room-suites';
import { DesignRoom } from './design-room/design-room';

// Frames the room must drop or survive: the suite every product's room runs.
describeHostileFrames({ Room: DesignRoom, item: 'design' });
