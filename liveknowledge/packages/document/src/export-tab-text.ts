// This product's name on the JSON a tab exports as (@liveworkspace/document-model/export-tab-text).
import {
  tabToJsonTextAs,
  type ExportedTabEnvelope as TabEnvelope,
} from '@liveworkspace/document-model/export-tab-text';
import type { Tab } from './index';

const TAB_KIND = 'liveknowledge.tab';

export type ExportedTabEnvelope = TabEnvelope<typeof TAB_KIND>;

export function tabToJsonText(tab: Tab): string {
  return tabToJsonTextAs(TAB_KIND, tab);
}
