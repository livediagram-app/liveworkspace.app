// A created design's seeded tabs may give a `template` in place of `elements`
// (docs/specs/015-api/api.md, POST /api/designs): compiled here by the edit-operations engine's `applyReplace`,
// as a `replace` changeset compiles, so the CLI and the MCP create designs the way they replace tabs. A tab marked
// `compile: true` (the CLI's) is compiled whatever it gives: its elements or a template, in its theme, layout and
// finish. A template makes a site (docs/specs/030-site/section-library.md "The fork's template kinds"), which takes no
// elements beside it. A tab the engine refuses refuses the whole create, by its id, before anything is written.

import { creationIntentOf, type CreationIntent } from '@livesites/api-schema';
import { isFinish, isRecord, type Tab } from '@livesites/design';
import { applyReplace, type ApplyOutcome } from '@livesites/edit-operations';
import { engineLog } from '../changesets/log';
import { engineRefusal } from '../changesets/request';

type Refusal = { status: number; body: Record<string, unknown> };

type CompiledSeed = { tabs: unknown[]; intent: CreationIntent | null } | { refusal: Refusal };

// What a seeded tab is compiled from: its template, its elements, or both (refused: a template's site takes none);
// null when it is stored as given.
type Source = { template?: string; elements?: unknown[] };

function sourceOf(tab: Record<string, unknown>): Source | null {
  if (tab.compile === true) {
    const template = typeof tab.template === 'string' ? tab.template : undefined;
    const elements = Array.isArray(tab.elements) ? tab.elements : undefined;
    if (template === undefined) return { elements: elements ?? [] };
    return elements === undefined ? { template } : { template, elements };
  }
  if (tab.template === undefined || tab.elements !== undefined) return null;
  return { template: tab.template as string };
}

const layoutOf = (raw: Record<string, unknown>): { layout?: 'auto' | 'preserve' } =>
  raw.layout === 'auto' || raw.layout === 'preserve' ? { layout: raw.layout } : {};

function compile(raw: Record<string, unknown>, source: Source, designId: string): ApplyOutcome {
  const tabId = raw.id as string;
  const options = {
    tabId,
    name: typeof raw.name === 'string' ? raw.name : 'Tab',
    ...(typeof raw.theme === 'string' ? { themeId: raw.theme } : {}),
    ...(isFinish(raw.finish) ? { finish: raw.finish } : {}),
    log: engineLog({ designId, tabId }),
  };
  if (source.template === undefined)
    return applyReplace(null, { elements: source.elements!, ...layoutOf(raw) }, options);
  if (source.elements?.length)
    return {
      errors: [
        {
          code: 'invalid_value',
          details: ['template: a template makes a site, which takes no elements beside it'],
          hint: 'give the template alone, then change the site with livesites site change',
        },
      ],
    };
  return applyReplace(null, { template: source.template }, options);
}

export function compileSeededTabs(tabs: readonly unknown[], designId: string): CompiledSeed {
  const out: unknown[] = [];
  let first: Tab | null = null;
  for (const [index, raw] of tabs.entries()) {
    const source = isRecord(raw) && typeof raw.id === 'string' ? sourceOf(raw) : null;
    if (!isRecord(raw) || !source) {
      out.push(raw);
      continue;
    }
    const tabId = raw.id as string;
    const { template: _t, compile: _c, layout: _l, ...rest } = raw;
    const compiled = compile(raw, source, designId);
    if ('errors' in compiled) {
      console.info('[designs] seeded tab refused', {
        designId,
        tabId,
        code: compiled.errors[0]?.code,
      });
      const refusal = engineRefusal(compiled.errors);
      return { refusal: { status: refusal.status, body: { ...refusal.body, tabId } } };
    }
    console.info('[designs] seeded tab compiled', {
      designId,
      tabId,
      source: Object.keys(source).join('+'),
    });
    out.push({ ...rest, ...compiled.tab });
    if (index === 0) first = compiled.tab;
  }
  return { tabs: out, intent: first ? creationIntentOf(first) : null };
}
