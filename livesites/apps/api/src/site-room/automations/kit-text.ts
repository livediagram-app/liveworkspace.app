// The site's text for Summarise with AI (blueprint automations.md "The kit": text;
// liveworkspace/docs/specs/018-automations/automations.md "AI"): the platform's room text
// (@liveworkspace/api-kit/room/automations/kit-text) over the site's own words, each page's title and the text of its
// sections. One tab's, or every tab's in order under its name, read a tab at a time and stopped once the model's window
// is full. A tab with no site yet has none.
import { AI_SUMMARISE_TEXT_MAX } from '@liveworkspace/automations/item';
import { itemText } from '@liveworkspace/api-kit/room/automations/kit-text';
import { siteWords } from '@livesites/site-views';
import { getTab } from '../../db/tabs';
import type { SiteEnv, TabDTO } from '../../types';
import { readSiteTabs } from '../site-content';

/** One tab's text, or the whole site's: each tab under its name, until the model's window is full. */
export const siteText = (env: SiteEnv, siteId: string, tabId?: string): Promise<string> =>
  itemText<TabDTO>(
    {
      tabs: () => readSiteTabs(env, siteId),
      tab: (id) => getTab(env, siteId, id),
      render: (tab) => (tab.site ? siteWords(tab.site) : ''),
      max: AI_SUMMARISE_TEXT_MAX,
    },
    tabId,
  );
