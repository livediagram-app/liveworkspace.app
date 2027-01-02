// @vitest-environment jsdom
import { describePresenceState } from '@liveworkspace/editor-suites/presence-state-suite';
import { AWAY_AFTER_MS } from '@liveworkspace/workbench/lib/identity';
import { RELATIVE_TICK_MS } from '@/lib/relative-time';
import { usePresenceState } from './usePresenceState';

describePresenceState({ usePresenceState, AWAY_AFTER_MS, RELATIVE_TICK_MS });
