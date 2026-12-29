// The name a Dashboard slot's menu header gives it (docs/specs/026-plan/plan-tabs.md "The slot's menu"): its own name,
// the tab it shows, a utility's or file's own title, its generated heading (a metric's, a chart's), else what kind of
// thing it holds, and "Slot" when nothing says more.
import type { ItemTypeDef } from '@liveplanner/items';
import { slotNameOf, type DashboardContent, type Element, type Tab } from '@liveplanner/project';
import { generatedSlotName } from './SlotNameField';

const KIND_NAMES: Readonly<Record<string, string>> = {
  note: 'Note',
  title: 'Title',
  status: 'Status',
  checklist: 'Checklist',
  'key-date': 'Key Date',
  links: 'Links',
  embed: 'Embed File',
  tab: 'Tab',
};

const SHAPE_NAMES: Readonly<Record<string, string>> = {
  'plan-board': 'Board',
  'plan-sheet': 'Sheet',
};

export const SLOT_MENU_FALLBACK = 'Slot';

export function slotMenuTitle(
  content: DashboardContent,
  element: Element | undefined,
  tabs: readonly Pick<Tab, 'id' | 'name'>[],
  types?: readonly ItemTypeDef[],
): string {
  const own = slotNameOf(content);
  if (own) return own;
  if (content.type === 'tab') {
    const name = tabs.find((t) => t.id === content.tabId)?.name.trim();
    if (name) return name;
  }
  if ('title' in content && typeof content.title === 'string' && content.title.trim())
    return content.title.trim();
  if (content.type === 'embed' && content.liveName?.trim()) return content.liveName.trim();
  const generated = generatedSlotName(content, element, types);
  if (generated) return generated;
  const shape = element && 'shape' in element ? SHAPE_NAMES[String(element.shape)] : undefined;
  return shape ?? KIND_NAMES[content.type] ?? SLOT_MENU_FALLBACK;
}
