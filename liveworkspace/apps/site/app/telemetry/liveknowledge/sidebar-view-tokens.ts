// The sidebar's views (liveknowledge/apps/editor/components/sidebar-views, docs/specs/030-knowledgebase/sidebar-views.md
// "Telemetry"): every token their computed emitters can send, declared once for computed-emitters.ts and charted in
// catalogue/knowledge.ts. For You's counting kinds snooze (and undo it) as Watching does; Jump Back In has only its row.
export const PAGES_FILTERS = [
  'PagesFilterAll',
  'PagesFilterMine',
  'PagesFilterDue',
  'PagesFilterWaiting',
];
export const RECENT_FILTERS = [
  'RecentFilterEveryone',
  'RecentFilterPeople',
  'RecentFilterAgents',
  'RecentFilterMe',
];
const FOR_YOU_SNOOZING = ['Approval', 'Suggestions', 'Question', 'Due', 'Reading', 'Watching'];
export const FOR_YOU_ROWS = [...FOR_YOU_SNOOZING, 'Jump'].map((k) => `ForYou${k}Row`);
export const FOR_YOU_ACTIONS = [
  'ForYouApprovalReview',
  'ForYouSuggestionsReview',
  'ForYouQuestionWrite',
  'ForYouDueVerify',
  'ForYouReadingRead',
  'ForYouWatchingOpen',
];
export const FOR_YOU_SNOOZES = FOR_YOU_SNOOZING.map((k) => `ForYou${k}Snooze`);
export const FOR_YOU_UNDOS = FOR_YOU_SNOOZING.map((k) => `ForYou${k}Undo`);
export const FOR_YOU_USED = [
  ...FOR_YOU_ROWS,
  ...FOR_YOU_ACTIONS,
  ...FOR_YOU_SNOOZES,
  ...FOR_YOU_UNDOS,
];
