// Describe a Document's eval set (docs/specs/007-editor/describe-a-document.md "Quality: the eval set"): described and
// pasted documents of every kind, each with the replies a real model gave for it, in the order the steps ask. CI
// scores them (document-eval.test.ts) without a model; `eval:record` (scripts/record-document-eval.ts) asks a real
// model again with a person's own key and rewrites each case's replies; a local Worker with DRAFTS_RECORDED=1
// answers from them (../recorded.ts). Add a case: a JSON file here with its input and empty replies, listed below,
// then record it.
import type { DocumentDraftInput, DocumentDraftKind } from '@livedocuments/api-schema';
import slideAllHandsTen from './cases/slide-all-hands-ten.json';
import slideProductLaunch from './cases/slide-product-launch.json';
import slideOnboarding from './cases/slide-onboarding.json';
import slideSeedPitch from './cases/slide-seed-pitch.json';
import slideRetro from './cases/slide-retro.json';
import slideSecurity from './cases/slide-security.json';
import slideBookClub from './cases/slide-book-club.json';
import slidePastedMeetingNotes from './cases/slide-pasted-meeting-notes.json';
import slidePastedReport from './cases/slide-pasted-report.json';
import slideWaterCycle from './cases/slide-water-cycle.json';
import infoRecycling from './cases/info-recycling.json';
import infoCoffee from './cases/info-coffee.json';
import infoRemoteWork from './cases/info-remote-work.json';
import infoValues from './cases/info-values.json';
import infoPastedSurvey from './cases/info-pasted-survey.json';
import infoHistory from './cases/info-history.json';
import infoSleep from './cases/info-sleep.json';
import articleFourDayWeek from './cases/article-four-day-week.json';
import articleGarden from './cases/article-garden.json';
import articleOnboardingGuide from './cases/article-onboarding-guide.json';
import articlePastedNotes from './cases/article-pasted-notes.json';
import articlePastedWord from './cases/article-pasted-word.json';
import articleTravel from './cases/article-travel.json';
import articleCodeReview from './cases/article-code-review.json';
import articleBudget from './cases/article-budget.json';

export type EvalCase = {
  id: string;
  kind: DocumentDraftKind;
  // A description, or a document pasted in (Markdown, a Word document's text).
  source: 'described' | 'pasted';
  input: DocumentDraftInput;
  // The model the replies came from.
  model: string;
  replies: {
    // The outline step's one reply.
    outline: string;
    // Regenerate's replies for some rows, by row.
    rows?: string[];
    // Each row's page step: its replies in the order asked (a category, a layout of it, then its words; or a section).
    pages: string[][];
  };
};

// Each kind's first case answers a local Worker's request whose words match no case (../recorded.ts): the ten-slide
// deck, three infographic pages and the five-section article the browser checks make.
export const EVAL_CASES: readonly EvalCase[] = [
  slideAllHandsTen,
  slideProductLaunch,
  slideOnboarding,
  slideSeedPitch,
  slideRetro,
  slideSecurity,
  slideBookClub,
  slidePastedMeetingNotes,
  slidePastedReport,
  slideWaterCycle,
  infoRecycling,
  infoCoffee,
  infoRemoteWork,
  infoValues,
  infoPastedSurvey,
  infoHistory,
  infoSleep,
  articleFourDayWeek,
  articleGarden,
  articleOnboardingGuide,
  articlePastedNotes,
  articlePastedWord,
  articleTravel,
  articleCodeReview,
  articleBudget,
] as EvalCase[];
