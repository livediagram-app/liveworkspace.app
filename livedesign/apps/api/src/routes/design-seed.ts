// A created design's seeded tabs may give a `template` in place of `elements`
// (docs/specs/015-api/api.md, POST /api/designs): compiled here by the edit-operations engine's `applyReplace`,
// as a `replace` changeset compiles, so the CLI and the MCP create designs the way they replace tabs. A tab marked
// `compile: true` (the CLI's) is compiled whatever it gives: its elements, a template, or the template with its
// elements added onto it, in its theme, layout and finish. A tab the engine refuses refuses the whole create, by its
// id, before anything is written.

import { creationIntentOf, type CreationIntent } from '@livedesign/api-schema';
import { isFinish, isRecord, type Tab } from '@livedesign/design';
import { applyReplace, type ApplyOutcome } from '@livedesign/edit-operations';
import { engineLog } from '@liveworkspace/api-kit/changeset-log';
import { engineRefusal } from '../changesets/request';

type Refusal = { status: number; body: Record<string, unknown> };

type CompiledSeed = { tabs: unknown[]; intent: CreationIntent | null } | { refusal: Refusal };

// What a seeded tab is compiled from: its template, its elements, or both (the elements then added onto the
// template's tab); null when it is stored as given.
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
  const built = applyReplace(null, { template: source.template }, options);
  if ('errors' in built || !source.elements?.length) return built;
  // The elements given beside a template go onto the tab it built, where they were drawn, as the MCP adds them.
  return applyReplace(
    built.tab,
    { elements: [...built.tab.elements, ...source.elements], layout: 'preserve' },
    options,
  );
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
