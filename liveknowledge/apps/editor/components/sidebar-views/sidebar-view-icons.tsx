// The sidebar views' icons (docs/specs/004-interface-design/iconography.md): vendored Lucide glyphs.
import {
  lucideBell,
  lucideBookOpen,
  lucideCheck,
  lucideChevronDown,
  lucideCircleCheck,
  lucideCircleHelp,
  lucideClock,
  lucideEllipsis,
  lucideEye,
  lucideHistory,
  lucidePencilLine,
  lucideTimer,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveknowledge/ui';

export const BellIcon = lucideGlyph(lucideBell, 16);
export const ApprovalGlyph = lucideGlyph(lucideCircleCheck, 13);
export const SuggestionGlyph = lucideGlyph(lucidePencilLine, 13);
export const QuestionGlyph = lucideGlyph(lucideCircleHelp, 13);
export const DueGlyph = lucideGlyph(lucideClock, 13);
export const ReadingGlyph = lucideGlyph(lucideBookOpen, 13);
export const WatchingGlyph = lucideGlyph(lucideEye, 13);
export const RecentGlyph = lucideGlyph(lucideHistory, 13);
export const SnoozeIcon = lucideGlyph(lucideTimer, 14);
export const FoldIcon = lucideGlyph(lucideChevronDown, 14);
export const RowMoreIcon = lucideGlyph(lucideEllipsis, 18);
export const CaughtUpIcon = lucideGlyph(lucideCheck, 16);
