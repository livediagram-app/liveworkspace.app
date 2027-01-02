// Fourteen apps, for tests and pictures alone (Work Tracker 2202): the lists that show the apps by category have to hold
// up as apps are added, so their tests and screenshots are also given five, five and four. The six that don't exist are
// made up, and nothing that ships imports this file (`fourteen-apps.test.ts`).

import { APP_SITES, type AppCategoryId, type AppSite, type SiteId } from './index';

const madeUp = (
  name: string,
  category: AppCategoryId,
  makes: string,
  accent: string,
  deep: string,
  light: string,
): AppSite => ({
  id: `${name}.app` as SiteId,
  name,
  url: `https://www.${name}.app`,
  pitch: makes,
  category,
  makes,
  accent,
  deep,
  light,
});

export const FOURTEEN_APPS: readonly AppSite[] = [
  ...APP_SITES,
  madeUp('livenumbers', 'work', 'Models · charts · forecasts', '#14b8a6', '#0f766e', '#2dd4bf'),
  madeUp('liverecordings', 'work', 'Videos · captions · clips', '#6366f1', '#4338ca', '#818cf8'),
  madeUp('livecourses', 'knowledge', 'Lessons · quizzes · awards', '#f97316', '#c2410c', '#fb923c'),
  madeUp(
    'liveresearch',
    'knowledge',
    'Interviews · notes · findings',
    '#3b82f6',
    '#1d4ed8',
    '#60a5fa',
  ),
  madeUp('livehiring', 'people', 'Roles · interviews · offers', '#22c55e', '#15803d', '#4ade80'),
  madeUp('liverotas', 'people', 'Shifts · swaps · time off', '#ef4444', '#b91c1c', '#f87171'),
];
