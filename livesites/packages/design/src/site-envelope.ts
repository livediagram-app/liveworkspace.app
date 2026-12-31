// The whole-design envelope: the contents of a `.livesites` file, as the
// CLI's pull files write it and read it back. The sibling of the per-tab `livesites.tab` envelope in
// export-tab-text.ts: same shape (kind, schemaVersion, exportedAt), one
// design with every tab and each tab's per-design folder. An older file's `presentation` (the slide deck
// livesites no longer has, docs/specs/012-collaboration/presentation-mode.md) is read past.
// Images stay references to livesites's image store; no bytes are embedded. The site's component library
// (docs/specs/009-elements/components.md) rides beside its tabs as `components` when it has one, so the instances on
// the tabs draw after an import; a file without it reads as a site without one. Its Automations rules
// (docs/specs/013-workspace/automations.md) ride as `automations` when it has any.

import { remapComponentTabLinks } from '@liveworkspace/design-model/components';
import { remapTabLinks } from '@liveworkspace/model-core/id-remap';
import { isValidCanvasComponent, type CanvasComponent } from './element-types';
import type { Tab } from './tab-type';

export const SITE_ENVELOPE_KIND = 'livesites.site';
export const SITE_SCHEMA_VERSION = 1;

export type EnvelopeTab = Tab & { folder?: string; folderColor?: string };

export type SiteEnvelope = {
  kind: typeof SITE_ENVELOPE_KIND;
  schemaVersion: number;
  exportedAt: number;
  site: {
    id: string;
    name: string;
    tabs: EnvelopeTab[];
    components?: CanvasComponent[];
    // The site's Automations rules as its file carries them: each rule's body and whether it was on, read back
    // through the rules' own check, so they are opaque here. Absent from a file with none, and from every file
    // written before rules.
    automations?: unknown[];
  };
};

type SiteEnvelopeFailure = 'not_json' | 'wrong_kind' | 'unsupported_version' | 'malformed';

export function siteToEnvelopeText(
  liveDoc: { id: string; name: string; automations?: readonly unknown[] },
  tabs: EnvelopeTab[],
  exportedAt: number,
  components: readonly CanvasComponent[] = [],
): string {
  const envelope: SiteEnvelope = {
    kind: SITE_ENVELOPE_KIND,
    schemaVersion: SITE_SCHEMA_VERSION,
    exportedAt,
    site: {
      id: liveDoc.id,
      name: liveDoc.name,
      tabs,
      ...(components.length > 0 ? { components: [...components] } : {}),
      ...(liveDoc.automations?.length ? { automations: [...liveDoc.automations] } : {}),
    },
  };
  return JSON.stringify(envelope, null, 2);
}

function isTab(value: unknown): value is EnvelopeTab {
  if (!value || typeof value !== 'object') return false;
  const t = value as Record<string, unknown>;
  return typeof t.id === 'string' && typeof t.name === 'string' && Array.isArray(t.elements);
}

export function parseSiteEnvelope(
  text: string,
): { ok: true; envelope: SiteEnvelope } | { ok: false; failure: SiteEnvelopeFailure } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, failure: 'not_json' };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, failure: 'malformed' };
  const r = raw as Record<string, unknown>;
  if (r.kind !== SITE_ENVELOPE_KIND) return { ok: false, failure: 'wrong_kind' };
  if (
    typeof r.schemaVersion !== 'number' ||
    r.schemaVersion > SITE_SCHEMA_VERSION ||
    r.schemaVersion < 1
  ) {
    return { ok: false, failure: 'unsupported_version' };
  }
  const d = r.site as Record<string, unknown> | undefined;
  if (
    !d ||
    typeof d.id !== 'string' ||
    typeof d.name !== 'string' ||
    !Array.isArray(d.tabs) ||
    !d.tabs.every(isTab)
  ) {
    return { ok: false, failure: 'malformed' };
  }
  // A malformed main is left behind: its instances draw as missing, the rest of the file still reads.
  const components = Array.isArray(d.components) ? d.components.filter(isValidCanvasComponent) : [];
  return {
    ok: true,
    envelope: {
      kind: SITE_ENVELOPE_KIND,
      schemaVersion: r.schemaVersion,
      exportedAt: typeof r.exportedAt === 'number' ? r.exportedAt : 0,
      site: {
        id: d.id,
        name: d.name,
        tabs: d.tabs,
        ...(components.length > 0 ? { components } : {}),
        // Anything but a list is no rules; what each entry holds is the rules' own check's to read.
        ...(Array.isArray(d.automations) ? { automations: d.automations as unknown[] } : {}),
      },
    },
  };
}

// A copy of an envelope's design (the Drive mirror's import door, liveworkspace/docs/specs/005-drive/drive.md): fresh tab ids, with
// the tab links following them, so the copy navigates like the original. Mains keep their ids: the instances name them.
// `tabIds` is each tab's id in the file to its id in the copy, for whatever else names a tab (the file's rules).
export function copySiteEnvelope(
  envelope: SiteEnvelope,
  // Each tab's new id, in order: random, unless the import must find its own tabs again (index-app import-item.ts).
  newTabId: () => string = () => crypto.randomUUID(),
): {
  tabs: EnvelopeTab[];
  components: CanvasComponent[];
  tabIds: Map<string, string>;
} {
  const idMap = new Map(envelope.site.tabs.map((t) => [t.id, newTabId()] as const));
  const tabs = envelope.site.tabs.map((t) => ({
    ...t,
    id: idMap.get(t.id)!,
    elements: remapTabLinks(t.elements, idMap),
  }));
  return {
    tabs,
    components: remapComponentTabLinks(envelope.site.components ?? [], idMap),
    tabIds: idMap,
  };
}
