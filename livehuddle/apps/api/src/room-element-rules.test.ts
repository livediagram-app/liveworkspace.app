import { describeRoomElementRules } from '@liveworkspace/api-core/testing/room-element-rules-suite';
import { ROOM_ELEMENT_RULES } from './room-element-rules';

// What this app's room refuses in a relayed element.
describeRoomElementRules({ ROOM_ELEMENT_RULES, scaledText: false, shape: 'signpost' });
