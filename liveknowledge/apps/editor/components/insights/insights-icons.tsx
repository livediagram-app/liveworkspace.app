// Insights' icons (docs/specs/004-interface-design/iconography.md): vendored Lucide glyphs.
import {
  lucideBell,
  lucideBookOpen,
  lucideChartColumn,
  lucideCheck,
  lucideChevronRight,
  lucideListChecks,
  lucideCircleHelp,
  lucideCpu,
  lucideEllipsis,
  lucideEye,
  lucideEyeOff,
  lucideGitPullRequest,
  lucideHeartPulse,
  lucideKey,
  lucideLayers,
  lucideMail,
  lucideMessageSquare,
  lucidePencilLine,
  lucidePlus,
  lucideScale,
  lucideShieldCheck,
  lucideSmile,
  lucideSquareCode,
  lucideStamp,
  lucideStar,
  lucideUser,
  lucideUsers,
  lucideWorkflow,
  lucideX,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveknowledge/ui';

export const AgentIcon = lucideGlyph(lucideCpu, 18);
export const McpIcon = lucideGlyph(lucideWorkflow, 18);
export const CliIcon = lucideGlyph(lucideSquareCode, 18);
export const TokenIcon = lucideGlyph(lucideKey, 18);
export const ConflictIcon = lucideGlyph(lucideScale, 18);
export const QuestionIcon = lucideGlyph(lucideCircleHelp, 18);
export const SuggestionIcon = lucideGlyph(lucideGitPullRequest, 18);
export const HealthIcon = lucideGlyph(lucideHeartPulse, 18);
export const ContextIcon = lucideGlyph(lucideLayers, 18);
export const ReadsIcon = lucideGlyph(lucideBookOpen, 18);
export const MostReadIcon = lucideGlyph(lucideChartColumn, 18);
export const NotReadIcon = lucideGlyph(lucideEyeOff, 18);
export const RowChevronIcon = lucideGlyph(lucideChevronRight, 14);
export const AttentionIcon = lucideGlyph(lucideListChecks, 18);
export const ConflictSmallIcon = lucideGlyph(lucideScale, 14);
export const QuestionSmallIcon = lucideGlyph(lucideCircleHelp, 14);
export const SuggestionSmallIcon = lucideGlyph(lucideGitPullRequest, 14);
export const AddIcon = lucideGlyph(lucidePlus, 14);
export const DismissIcon = lucideGlyph(lucideX, 16);
export const MoreIcon = lucideGlyph(lucideEllipsis, 16);
export const WriteIcon = lucideGlyph(lucidePencilLine, 14);
export const AiEditingSmallIcon = lucideGlyph(lucideShieldCheck, 16);
export const MailIcon = lucideGlyph(lucideMail, 14);
export const RemindIcon = lucideGlyph(lucideBell, 14);
// Work Tracker 1701, 1702, 1705: open comments, waiting approvals, Most Liked, Most Followed, Best Health.
export const CommentIcon = lucideGlyph(lucideMessageSquare, 18);
export const CommentSmallIcon = lucideGlyph(lucideMessageSquare, 14);
export const ApprovalIcon = lucideGlyph(lucideStamp, 18);
export const ApprovalSmallIcon = lucideGlyph(lucideStamp, 14);
// A smile, as a page's reactions are: its ink is centred on its box, which a heart's is not (the optical audit,
// knowledge-audit.spec.ts, found the heart 0.88px low in its tile).
export const LikedIcon = lucideGlyph(lucideSmile, 18);
export const FollowedIcon = lucideGlyph(lucideEye, 18);
export const BestHealthIcon = lucideGlyph(lucideStar, 18);
// Work Tracker 1699, 1700, 1703, 1704: Edits Over 14 Days, Top Contributors, Pages With One Writer, a kind with none.
export const EditsIcon = lucideGlyph(lucidePencilLine, 18);
export const ContributorsIcon = lucideGlyph(lucideUsers, 18);
export const OneWriterIcon = lucideGlyph(lucideUser, 18);
export const NoneIcon = lucideGlyph(lucideCheck, 14);
