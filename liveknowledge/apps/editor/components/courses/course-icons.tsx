// The Courses view's glyphs (docs/specs/030-knowledgebase/courses.md), from the shared Lucide set.
import {
  lucideArrowUpDown,
  lucideChevronDown,
  lucideChevronUp,
  lucideBookOpen,
  lucideCalendar,
  lucideChartColumn,
  lucideSlidersHorizontal,
  lucideCheck,
  lucideChevronLeft,
  lucideChevronRight,
  lucideCircleCheck,
  lucideCircleDot,
  lucideCircleHelp,
  lucideDownload,
  lucideEye,
  lucideGraduationCap,
  lucideGripVertical,
  lucideHammer,
  lucideLink,
  lucideListOrdered,
  lucideMessageSquare,
  lucidePenTool,
  lucidePlus,
  lucideSparkles,
  lucideTextCursorInput,
  lucideTrash2,
  lucideType,
  lucideUsers,
  lucideX,
  lucidePencil,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveknowledge/ui';
import type { QuestionStyle } from '@liveknowledge/api-schema';

export const CoursesViewIcon = lucideGlyph(lucideGraduationCap, 16);
export const CourseIcon = lucideGlyph(lucideGraduationCap, 18);
export const LearnIcon = lucideGlyph(lucideBookOpen, 14);
export const BuildIcon = lucideGlyph(lucideHammer, 14);
export const AddIcon = lucideGlyph(lucidePlus, 14);
export const RemoveIcon = lucideGlyph(lucideTrash2, 14);
export const CloseIcon = lucideGlyph(lucideX, 16);
export const BackIcon = lucideGlyph(lucideChevronLeft, 16);
export const NextIcon = lucideGlyph(lucideChevronRight, 16);
export const ChevronIcon = lucideGlyph(lucideChevronRight, 14);
export const UpIcon = lucideGlyph(lucideChevronUp, 14);
export const DownIcon = lucideGlyph(lucideChevronDown, 14);
export const DoneIcon = lucideGlyph(lucideCircleCheck, 16);
export const TickIcon = lucideGlyph(lucideCheck, 14);
export const SmallTickIcon = lucideGlyph(lucideCheck, 11);
export const DraftIcon = lucideGlyph(lucideSparkles, 14);
export const PeopleIcon = lucideGlyph(lucideUsers, 14);
export const DueIcon = lucideGlyph(lucideCalendar, 14);
export const ExportIcon = lucideGlyph(lucideDownload, 14);
export const GripIcon = lucideGlyph(lucideGripVertical, 14);
export const ReadIcon = lucideGlyph(lucideEye, 14);
export const EditIcon = lucideGlyph(lucidePencil, 14);

/** Each style's glyph, as its tile and its chip wear it. */
export const STYLE_ICONS: Record<QuestionStyle, ReturnType<typeof lucideGlyph>> = {
  multiple_choice: lucideGlyph(lucideCircleDot, 14),
  true_false: lucideGlyph(lucideCheck, 14),
  scenario: lucideGlyph(lucideMessageSquare, 14),
  put_in_order: lucideGlyph(lucideListOrdered, 14),
  match_pairs: lucideGlyph(lucideLink, 14),
  fill_the_gap: lucideGlyph(lucideTextCursorInput, 14),
  short_answer: lucideGlyph(lucideType, 14),
  spot_it: lucideGlyph(lucideEye, 14),
  confirm_read: lucideGlyph(lucideCircleCheck, 14),
  sign_off: lucideGlyph(lucidePenTool, 14),
};
export const HelpIcon = lucideGlyph(lucideCircleHelp, 14);
// The bottom-right cluster's buttons, at its icons' size (packages/workbench cluster-strip).
export const LearnersClusterIcon = lucideGlyph(lucideUsers, 16);
export const ResultsClusterIcon = lucideGlyph(lucideChartColumn, 16);
export const SettingsClusterIcon = lucideGlyph(lucideSlidersHorizontal, 16);
export const LearnClusterIcon = lucideGlyph(lucideBookOpen, 16);
export const BuildClusterIcon = lucideGlyph(lucideHammer, 16);
export const SortIcon = lucideGlyph(lucideArrowUpDown, 14);
