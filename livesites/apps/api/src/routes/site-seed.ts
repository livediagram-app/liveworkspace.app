// A created site's seeded tabs, as a caller gives them (docs/specs/015-api/api.md, POST /api/sites). A tab giving a
// `template` is made the site that template starts, as the MCP's create_site makes it; an agent's with nothing in it is
// made blank. An agent's tab giving elements refuses the whole create by its id, before anything is written: a site is
// made of pages and sections (docs/specs/024-agents/site-for-agents.md "No drawn elements"). An editor's own create (a
// site synced back from Offline Mode, an import) keeps every element its tabs hold.
import {
  ELEMENTS_RETIRED_ERROR,
  NO_ELEMENTS_CREATE_WORDS,
  creationIntentOf,
  type CreationIntent,
} from '@livesites/api-schema';
import { isFinish, isRecord, type Tab } from '@livesites/design';
import { buildBlankTab } from '@livesites/templates';
import { siteOfStart, siteStartOf, unknownSiteTemplateText } from '@livesites/templates/site';

type Refusal = { status: number; body: { error: string; message: string; tabId: string } };

type Seeded = { tabs: unknown[]; intent: CreationIntent | null } | { refusal: Refusal };

function tabOf(raw: Record<string, unknown>, tabId: string): Tab | { unknownTemplate: string } {
  const name = typeof raw.name === 'string' ? raw.name : 'Tab';
  const blank: Tab = {
    ...buildBlankTab(tabId, name, typeof raw.theme === 'string' ? raw.theme : undefined),
    ...(isFinish(raw.finish) ? { finish: raw.finish } : {}),
  };
  if (raw.template === undefined) return blank;
  const start = siteStartOf(raw.template);
  return start
    ? { ...blank, site: siteOfStart(start, name) }
    : { unknownTemplate: typeof raw.template === 'string' ? raw.template : 'not a template id' };
}

/** The tabs to store. `agent`: the create came with an API token; a tab a CLI marked `compile` counts as an agent's. */
export function seededTabsOf(tabs: readonly unknown[], siteId: string, agent: boolean): Seeded {
  const out: unknown[] = [];
  let first: Tab | null = null;
  for (const [index, raw] of tabs.entries()) {
    if (!isRecord(raw) || typeof raw.id !== 'string') {
      out.push(raw);
      continue;
    }
    const tabId = raw.id;
    const refused = (error: string, message: string): Seeded => {
      console.info('[sites] seeded tab refused', { siteId, tabId, code: error });
      return { refusal: { status: 400, body: { error, message, tabId } } };
    };
    const { template, compile, layout: _layout, ...rest } = raw;
    const byAgent = agent || compile === true;
    const drawn =
      rest.elements !== undefined && !(Array.isArray(rest.elements) && rest.elements.length === 0);
    if (byAgent && drawn) return refused(ELEMENTS_RETIRED_ERROR, NO_ELEMENTS_CREATE_WORDS);
    const made = template !== undefined ? !drawn : byAgent && rest.elements === undefined;
    if (!made && compile !== true) {
      out.push(raw);
      continue;
    }
    const tab = tabOf(raw, tabId);
    if ('unknownTemplate' in tab)
      return refused('template_unknown', unknownSiteTemplateText(tab.unknownTemplate));
    console.info('[sites] seeded tab made', { siteId, tabId, site: tab.site !== undefined });
    out.push({ ...rest, ...tab });
    if (index === 0) first = tab;
  }
  return { tabs: out, intent: first ? creationIntentOf(first) : null };
}
