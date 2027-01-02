'use client';

// What a template may need that every app has (liveworkspace/docs/specs/018-automations/automations.md "A gallery that
// suggests"): a channel to post in, and a plan, a knowledgebase, a Space or a document to write to. Two reads as the
// gallery opens (the item's connections, and the person's recent files, which is what the picker of each offers too),
// the files again when the person comes back to the page, so what was missing is seen as soon as it is made.

import { useEffect, useMemo } from 'react';
import type { App, Webhook } from '@liveworkspace/index-client';
import { APP_ITEMS, siteOfApp } from '@liveworkspace/sites';
import { useRecentFiles } from '@liveworkspace/workbench/components/connect/useRecentFiles';
import { useItemConnectionsState, type ItemConnections } from '../item-connections';
import type { AutomationsScope } from '../kit';
import { useAutomationsKit } from '../kit-context';
import type { GuidedTemplates, NeedView } from './types';

/** `ready`: null while it isn't known yet, or couldn't be read: nothing is called missing on a guess. */
export type Need = { ready: boolean | null; view: NeedView };

export type Setup = {
  connections: ItemConnections;
  /** The channels a message may go to, Slack's and Teams'. */
  channels: readonly Webhook[];
  needs: Readonly<Record<string, Need>>;
};

const COMES_BACK = 'It takes a minute. You come straight back here.';

const newIn = (app: App): string => `${siteOfApp(app).url}${APP_ITEMS[app].newPath}`;

// Each thing another app holds: where it is made, and what it is called.
const FILES: Readonly<Record<string, { apps: readonly App[]; a: string; one: string }>> = {
  plan: { apps: ['liveplanner'], a: 'a', one: 'Plan' },
  space: { apps: ['livehuddle'], a: 'a', one: 'Space' },
  knowledgebase: { apps: ['liveknowledge'], a: 'a', one: 'Knowledgebase' },
  document: { apps: ['livedocuments', 'livediagram'], a: 'a', one: 'Document' },
};

const isChannel = (w: Webhook): boolean => w.kind === 'slack' || w.kind === 'teams';

const noNeeds = () => ({});

export function useTemplateSetup(
  guided: GuidedTemplates,
  scope: AutomationsScope,
  signedIn: boolean,
): Setup {
  const { client } = useAutomationsKit().connections;
  const connections = useItemConnectionsState({ client, scope, signedIn });
  const { load } = connections;
  useEffect(() => load(), [load]);
  const files = useRecentFiles(client, scope.itemId);
  const useOwn = guided.useNeeds ?? noNeeds;
  const own = useOwn();
  return useMemo(() => {
    const channels = connections.connections.filter(isChannel);
    const needs: Record<string, Need> = {
      connection: {
        ready:
          connections.status === 'ready' ? channels.length > 0 : connections.refused ? false : null,
        view: {
          badge: 'Needs Slack',
          title: 'Slack isn’t connected yet',
          line: COMES_BACK,
          action: { label: 'Connect Slack' },
        },
      },
      ...own,
    };
    for (const [id, f] of Object.entries(FILES)) {
      const word = f.one === 'Space' ? f.one : f.one.toLowerCase();
      needs[id] = {
        ready:
          files.state === 'ready'
            ? files.items.some((i) => f.apps.includes(i.app) && i.access === 'edit')
            : null,
        view: {
          badge: `Needs ${f.a} ${f.one}`,
          title: `You have no ${word} yet`,
          line: COMES_BACK,
          action: { label: `Create ${f.a} ${f.one}`, href: newIn(f.apps[0]!) },
        },
      };
    }
    return { connections, channels, needs };
  }, [connections, files, own]);
}

/** The first of a template's needs that isn't there. */
export const missingNeed = (
  setup: Pick<Setup, 'needs'>,
  needs: readonly string[] = [],
): string | null => needs.find((id) => setup.needs[id]?.ready === false) ?? null;
