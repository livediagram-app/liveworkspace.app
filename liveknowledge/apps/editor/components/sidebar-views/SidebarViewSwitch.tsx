'use client';

// The sidebar's Pages and Recent (docs/specs/030-knowledgebase/sidebar-views.md "The switch"): the shared switch, with
// this editor's views and their names.
import type { ComponentProps } from 'react';
import {
  SidebarViewSwitch as SharedSwitch,
  sidebarPanelId,
  sidebarTabId,
} from '@liveworkspace/workbench/components/canvas/SidebarViewSwitch';
import type { SidebarView } from '@/lib/knowledge/sidebar-view-store';

export const VIEW_LABEL: Record<SidebarView, string> = {
  pages: 'Pages',
  recent: 'Recent',
};

export const tabIdOf: (view: SidebarView, scope: string) => string = sidebarTabId;
export const panelIdOf: (view: SidebarView, scope: string) => string = sidebarPanelId;

export function SidebarViewSwitch(
  props: Omit<ComponentProps<typeof SharedSwitch<SidebarView>>, 'labels'>,
) {
  return <SharedSwitch {...props} labels={VIEW_LABEL} />;
}
