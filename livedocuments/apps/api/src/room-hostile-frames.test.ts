import { describeHostileFrames } from '@liveworkspace/api-kit/testing/room-suites';
import { DocumentRoom } from './document-room/document-room';

// Frames the room must drop or survive: the suite every product's room runs.
describeHostileFrames({ Room: DocumentRoom, item: 'document' });
