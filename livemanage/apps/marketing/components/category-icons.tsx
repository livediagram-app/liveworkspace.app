import {
  lucideChartLine,
  lucideCalendarRange,
  lucideClipboardCheck,
  lucideHistory,
  lucideFolder,
  lucideListChecks,
  lucideLock,
  lucideMessagesSquare,
  lucidePlug,
  lucideRoute,
  lucideSparkles,
  lucideZap,
} from '@liveworkspace/icons/lucide';
import type { IconProps } from '@liveworkspace/ui';
import type { ComponentType } from 'react';
import { lucideGlyph } from '@/site';

/** One glyph a feature category, none shared. */
export const CATEGORY_ICONS: Record<string, ComponentType<IconProps>> = {
  timeline: lucideGlyph(lucideHistory, 14),
  catchups: lucideGlyph(lucideMessagesSquare, 14),
  performance: lucideGlyph(lucideChartLine, 14),
  reviews: lucideGlyph(lucideClipboardCheck, 14),
  year: lucideGlyph(lucideCalendarRange, 14),
  journeys: lucideGlyph(lucideRoute, 14),
  actions: lucideGlyph(lucideListChecks, 14),
  files: lucideGlyph(lucideFolder, 14),
  sharing: lucideGlyph(lucideLock, 14),
  automations: lucideGlyph(lucideZap, 14),
  'ai-help': lucideGlyph(lucideSparkles, 14),
  assistants: lucideGlyph(lucidePlug, 14),
};
