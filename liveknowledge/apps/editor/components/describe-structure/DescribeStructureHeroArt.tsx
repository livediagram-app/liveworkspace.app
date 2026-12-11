// Describe Structure's hero art (docs/specs/030-knowledgebase/editing.md "Describe Structure"; Work Tracker 1706):
// the Describe family (describeHeroArt), the words becoming a draft page's headings, the page still dashed.
import { describeHeroArt } from '@liveworkspace/ui/dialog-hero-art/describe-rule';

export const describeStructureHeroArt = describeHeroArt(
  'describe-structure',
  <>
    <rect
      x="56"
      y="2"
      width="36"
      height="40"
      rx="4"
      fill="var(--hero-plate)"
      stroke="var(--hero-mark)"
      strokeDasharray="2.5 2"
    />
    <rect x="61" y="7.5" width="22" height="3.6" rx="1.8" fill="var(--hero-mark)" />
    <rect x="61" y="14.5" width="4" height="2.6" rx="1.3" fill="var(--hero-mark)" />
    <rect x="67.5" y="14.5" width="18" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <rect x="61" y="20.5" width="4" height="2.6" rx="1.3" fill="var(--hero-mark)" />
    <rect x="67.5" y="20.5" width="14" height="2.6" rx="1.3" fill="var(--hero-line)" />
    <rect x="61" y="26.5" width="4" height="2.6" rx="1.3" fill="var(--hero-mark)" />
    <rect x="67.5" y="26.5" width="16" height="2.6" rx="1.3" fill="var(--hero-line)" />
  </>,
);
