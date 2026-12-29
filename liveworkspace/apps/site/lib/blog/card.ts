import { brandMarkSvg } from '@liveworkspace/brand/svg';
import {
  cardSubtitle,
  createSocialCard,
  type SocialCardOptions,
} from '@liveworkspace/ui/social-card';
import {
  BLOG_APPS,
  BLOG_ARTICLES,
  BLOG_TOPICS,
  articlesForApp,
  topicById,
  type BlogCard,
} from './index';

// The blog's share cards (liveworkspace/docs/specs/010-site/site.md "The Blog", Search): the platform's card, as the
// All Apps help draws it, with each page's own kicker, headline and line. One PNG per page that has one.

export const renderBlogCard = /* @__PURE__ */ createSocialCard({
  markSvg: brandMarkSvg({ app: 'livediagram', variant: 'full', scheme: 'light' }),
  wordmark: 'workspace',
  domain: 'liveworkspace.app',
  headline: 'Good ways of working,',
  pitch: () => 'Practical guides for teams, each with a board, plan or page to open.',
  footer: 'The liveworkspace Blog: guides you can use today.',
  colours: { ground: ['#f8fafc', '#e2e8f0'], ink: '#0f172a', accent: '#475569' },
});

/** Every card the blog has, by its file name without `.png`. */
export function blogCards(): BlogCard[] {
  return [
    'blog',
    ...BLOG_APPS.map((app) => `app-${app}` as const),
    ...BLOG_TOPICS.map((t) => `topic-${t.id}` as const),
    ...BLOG_ARTICLES.map((a) => `guide-${a.slug}` as const),
  ];
}

export const blogCardParams = () => blogCards().map((card) => ({ card: `${card}.png` }));

/** A card's words, from its file name (`guide-process-map.png`), or null for one the blog has not. */
export function blogCardFor(file: string): SocialCardOptions | null {
  if (!file.endsWith('.png')) return null;
  const card = file.slice(0, -4);
  if (!blogCards().includes(card as BlogCard)) return null;
  if (card === 'blog') return { kicker: 'Blog', title: 'Good ways of working, ready to use.' };
  if (card.startsWith('guide-')) {
    const article = BLOG_ARTICLES.find((a) => `guide-${a.slug}` === card)!;
    return {
      kicker: topicById(article.topic)?.name ?? 'Blog',
      title: article.title,
      subtitle: cardSubtitle(article.summary),
    };
  }
  if (card.startsWith('topic-')) {
    const topic = topicById(card.slice(6))!;
    return {
      kicker: 'Blog',
      title: `${topic.name} Guides`,
      subtitle: cardSubtitle(topic.description),
    };
  }
  const app = card.slice(4);
  const count = articlesForApp(app as (typeof BLOG_APPS)[number]).length;
  return {
    kicker: 'Blog',
    title: `${app} Guides`,
    subtitle: count
      ? `Practical guides for teams using ${app}.`
      : `The first ${app} guides are on their way.`,
  };
}
