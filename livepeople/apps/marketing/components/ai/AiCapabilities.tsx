import {
  lucideBell,
  lucideClipboardCheck,
  lucideListChecks,
  lucideMessagesSquare,
  lucideSquareTerminal,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import {
  AiCapabilityGrid,
  type AiCapability,
} from '@liveworkspace/marketing-site/components/ai/AiCapabilityGrid';
import { lucideGlyph } from '@/site';

// The tools in plain words (livepeople/docs/specs/015-api/mcp.md). A new one earns a card once it ships.
const CAPABILITIES: readonly AiCapability[] = [
  {
    icon: lucideGlyph(lucideUsers, 20),
    title: 'People',
    body: 'Finds who you have files on, by name. Reading someone’s file is a step of its own.',
  },
  {
    icon: lucideGlyph(lucideMessagesSquare, 20),
    title: 'Records',
    body: 'Reads the timeline and adds catchups, as drafts if you ask, performance entries, meetings, comments and journeys.',
  },
  {
    icon: lucideGlyph(lucideBell, 20),
    title: 'Reminders',
    body: 'Leaves something to bring up, so it is waiting in the next catchup.',
  },
  {
    icon: lucideGlyph(lucideListChecks, 20),
    title: 'Actions',
    body: 'Lists what is open across everyone you can open, and ticks off what is done.',
  },
  {
    icon: lucideGlyph(lucideClipboardCheck, 20),
    title: 'Reviews',
    body: 'Reads a period back to you while you write. The rating stays your call.',
  },
  {
    icon: lucideGlyph(lucideSquareTerminal, 20),
    title: 'From a terminal',
    body: 'The liveworkspace command line tool does the same, with the same access.',
  },
];

export const AiCapabilities = () => <AiCapabilityGrid items={CAPABILITIES} />;
