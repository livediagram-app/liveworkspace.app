import {
  lucideChartLine,
  lucideCalendarRange,
  lucideClipboardCheck,
  lucideHistory,
  lucideLayoutGrid,
  lucideLock,
  lucideMessagesSquare,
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
  dashboard: lucideGlyph(lucideLayoutGrid, 14),
  sharing: lucideGlyph(lucideLock, 14),
  automations: lucideGlyph(lucideZap, 14),
  assistants: lucideGlyph(lucideSparkles, 14),
};
