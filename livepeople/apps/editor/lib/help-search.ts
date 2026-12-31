// The help centre's articles, for the search panel.
import { articleHref, articles } from '@livepeople/help-registry';
import { articleTelemetryId } from '@livepeople/help-registry/telemetry';
import type { HelpSearchItem } from '@liveworkspace/workbench/lib/editor-search/types';

export const HELP_SEARCH_ITEMS: HelpSearchItem[] = articles.map((a) => ({
  id: `help:${a.categorySlug}/${a.slug}`,
  title: a.title,
  keywords: `${a.description} ${a.keywords}`,
  href: `/help${articleHref(a)}`,
  leaf: articleTelemetryId(a),
}));
