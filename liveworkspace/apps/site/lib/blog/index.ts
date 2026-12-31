import type { BrandApp } from '@liveworkspace/brand';
import { BRAND_APPS } from '@liveworkspace/brand';
import { isListedApp, type SiteId } from '@liveworkspace/sites';
import { thirtySixtyNinetyDayPlan } from './articles/30-60-90-day-plan';
import { aiKnowledgeBase } from './articles/ai-knowledge-base';
import { businessProposal } from './articles/business-proposal';
import { claudeArchitectureDiagram } from './articles/claude-architecture-diagram';
import { clientOnboarding } from './articles/client-onboarding';
import { connectClaude } from './articles/connect-claude-to-project-board';
import { contentCalendar } from './articles/content-calendar';
import { customerJourneyMap } from './articles/customer-journey-map';
import { diagramVersionControl } from './articles/diagram-version-control';
import { erDiagram } from './articles/er-diagram';
import { fishboneDiagram } from './articles/fishbone-diagram';
import { ganttChart } from './articles/gantt-chart';
import { importTrelloBoard } from './articles/import-trello-board';
import { incidentPostmortem } from './articles/incident-postmortem';
import { leaveJira } from './articles/leave-jira';
import { mermaidDiagramEditor } from './articles/mermaid-diagram-editor';
import { mobileAppWireframe } from './articles/mobile-app-wireframe';
import { moveFromAsana } from './articles/move-from-asana';
import { moveFromConfluence } from './articles/move-from-confluence';
import { moveFromLucidchart } from './articles/move-from-lucidchart';
import { moveWiki } from './articles/move-wiki-from-notion';
import { okrs } from './articles/okrs';
import { openVisioFile } from './articles/open-visio-file';
import { orgChart } from './articles/org-chart';
import { planningPoker } from './articles/planning-poker';
import { processMap } from './articles/process-map';
import { projectBrief } from './articles/project-brief';
import { publicRoadmap } from './articles/public-roadmap';
import { quarterlyBusinessReview } from './articles/quarterly-business-review';
import { raciMatrix } from './articles/raci-matrix';
import { simpleCrm } from './articles/simple-crm';
import { sprintPlanning } from './articles/sprint-planning';
import { sprintRetrospective } from './articles/sprint-retrospective';
import { standardOperatingProcedure } from './articles/standard-operating-procedure';
import { swotAnalysis } from './articles/swot-analysis';
import { terraformDiagram } from './articles/terraform-diagram';
import { trainingCourse } from './articles/training-course';
import { userStoryMap } from './articles/user-story-map';
import { virtualAllHands } from './articles/virtual-all-hands';
import { virtualOffice } from './articles/virtual-office-remote-teams';
import { websiteWireframe } from './articles/website-wireframe';
import { plainText } from './inline';
import type { BlogArticle, BlogTopic, BlogTopicId } from './types';

export type { BlogArticle, BlogTopic, BlogTopicId } from './types';

// The blog (liveworkspace/docs/specs/010-site/site.md "The Blog"): its guides, topics and filters, and the
// addresses and dates every page, the sitemap, the feed and the structured data read.

export const SITE_ORIGIN = 'https://www.liveworkspace.app';
export const BLOG_PATH = '/blog';
export const BLOG_FEED_PATH = '/blog/rss.xml';

export const BLOG_TOPICS: readonly BlogTopic[] = [
  {
    id: 'meetings',
    name: 'Better Meetings',
    description: 'Retrospectives, workshops and meetings that end with decisions someone owns.',
  },
  {
    id: 'ai',
    name: 'AI and Automation',
    description: 'Put the AI tools you already use to work on your boards, diagrams and pages.',
  },
  {
    id: 'planning',
    name: 'Planning',
    description: 'Map how the work happens, then turn it into a plan with owners and dates.',
  },
  {
    id: 'remote-work',
    name: 'Remote Work',
    description: 'Ways for a team spread across places and time zones to feel like one team.',
  },
  {
    id: 'knowledge',
    name: 'Team Knowledge',
    description: 'Keep what your team knows written down, owned and easy to find.',
  },
];

/** Every guide, newest first: the first is the blog's lead guide. */
export const BLOG_ARTICLES: readonly BlogArticle[] = [
  diagramVersionControl,
  moveFromLucidchart,
  terraformDiagram,
  openVisioFile,
  mermaidDiagramEditor,
  moveFromAsana,
  userStoryMap,
  customerJourneyMap,
  clientOnboarding,
  contentCalendar,
  standardOperatingProcedure,
  erDiagram,
  orgChart,
  simpleCrm,
  websiteWireframe,
  businessProposal,
  virtualAllHands,
  trainingCourse,
  fishboneDiagram,
  projectBrief,
  swotAnalysis,
  importTrelloBoard,
  ganttChart,
  moveFromConfluence,
  raciMatrix,
  leaveJira,
  planningPoker,
  claudeArchitectureDiagram,
  aiKnowledgeBase,
  mobileAppWireframe,
  quarterlyBusinessReview,
  sprintPlanning,
  thirtySixtyNinetyDayPlan,
  incidentPostmortem,
  okrs,
  publicRoadmap,
  sprintRetrospective,
  connectClaude,
  processMap,
  virtualOffice,
  moveWiki,
];

/** The apps the blog lists in `environment` (this build's when left out), in the order every app list is drawn (the brand's): an app held until
 *  launch (`@liveworkspace/sites` UNLISTED_APPS) has no chip, filter page, share card or sitemap row in staging and
 *  production, like every other list a person sees. */
export const blogAppsIn = (environment?: string): BrandApp[] =>
  (Object.keys(BRAND_APPS) as BrandApp[]).filter((app) =>
    isListedApp(`${app}.app` as SiteId, environment),
  );

/** The apps this build's blog lists (its NEXT_PUBLIC_DEPLOY_ENV). */
export const BLOG_APPS: readonly BrandApp[] = blogAppsIn();

export const articlePath = (slug: string) => `${BLOG_PATH}/${slug}`;
export const appPath = (app: BrandApp) => `${BLOG_PATH}/app/${app}`;
export const topicPath = (id: BlogTopicId) => `${BLOG_PATH}/topic/${id}`;

/** The share card of a blog page: one PNG each, at /blog/og/<card>.png. */
export type BlogCard = 'blog' | `app-${BrandApp}` | `topic-${BlogTopicId}` | `guide-${string}`;
export const cardPath = (card: BlogCard) => `${BLOG_PATH}/og/${card}.png`;

export function articleBySlug(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}

export function topicById(id: string): BlogTopic | undefined {
  return BLOG_TOPICS.find((t) => t.id === id);
}

export const isBlogApp = (id: string): id is BrandApp =>
  (BLOG_APPS as readonly string[]).includes(id);

export const articlesForApp = (app: BrandApp) => BLOG_ARTICLES.filter((a) => a.apps.includes(app));
export const articlesForTopic = (id: BlogTopicId) => BLOG_ARTICLES.filter((a) => a.topic === id);

/** The day the newest of these guides last changed (a filter's and the blog's own last-changed date). */
export function lastChanged(articles: readonly BlogArticle[]): string {
  return articles.reduce((latest, a) => (a.updated > latest ? a.updated : latest), '');
}

/** Read Next: the guide's own picks that exist, then the newest others, three in all. */
export function readNext(article: BlogArticle): BlogArticle[] {
  const picked = article.related.flatMap((slug) => {
    const found = articleBySlug(slug);
    return found && found.slug !== article.slug ? [found] : [];
  });
  const rest = BLOG_ARTICLES.filter((a) => a.slug !== article.slug && !picked.includes(a));
  return [...picked, ...rest].slice(0, 3);
}

/** Every word a reader reads in a guide, its heading to its last answer. */
export function articleWords(article: BlogArticle): string {
  const lines: string[] = [article.title, article.lede, article.answer];
  for (const section of article.sections) {
    lines.push(section.title);
    for (const block of section.blocks) {
      if (block.kind === 'p') lines.push(block.text);
      else if (block.kind === 'list') lines.push(...block.items);
      else if (block.kind === 'steps')
        for (const step of block.steps) lines.push(step.title, step.body);
      else if (block.kind === 'table') lines.push(...block.head, ...block.rows.flat());
      else lines.push(article.try.title, article.try.body);
    }
  }
  for (const { question, answer } of article.faq) lines.push(question, answer);
  return lines.map(plainText).join(' ');
}

/** Minutes to read it, at 220 words a minute, never under one. */
export function readMinutes(article: BlogArticle): number {
  const words = articleWords(article).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** `2026-12-29` as "29 December 2026", the same in every time zone and locale (no Date, no Intl). */
export function longDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number];
  return `${day} ${MONTHS[month - 1]} ${year}`;
}
