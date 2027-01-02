'use client';

// Which channel a template's message goes to (liveworkspace/docs/specs/018-automations/automations.md "A gallery that
// suggests", "Connections"): the item's Slack and Teams channels in one list, the message going through whichever is
// picked; with none, how to connect one, the other app, or an email to the owner in its place.

import type { AutomationOutgoing } from '@liveworkspace/automations';
import type { ItemPart, ItemQuestion } from '@liveworkspace/automations/item';
import type { Webhook } from '@liveworkspace/index-client';
import { Button } from '@liveworkspace/ui';
import { PanelField, PanelNote, PanelSelect } from '../step-panels/panel-parts';
import { NeedCard } from './NeedCard';
import type { Setup } from './use-setup';

const APP_NAME = { slack: 'Slack', teams: 'Teams' } as const;
type Via = keyof typeof APP_NAME;

/** The step posting through this connection. */
export const throughChannel = (
  step: ItemPart,
  w: Pick<Webhook, 'id' | 'name' | 'kind'>,
): ItemPart => ({
  ...step,
  via: w.kind,
  webhook: w.id,
  name: w.name,
});

export function ChannelField({
  question,
  step,
  onStep,
  setup,
  onConnect,
  onEmail,
}: {
  question: ItemQuestion;
  /** The step the question is about: a message, or the email put in its place. */
  step: ItemPart;
  onStep: (next: ItemPart) => void;
  setup: Setup;
  onConnect: () => void;
  onEmail: () => void;
}) {
  const { connections, channels } = setup;
  if (step.kind === 'email')
    return (
      <PanelNote>
        It goes to the owner by email instead. Connect a channel to post it there.
      </PanelNote>
    );
  const { via, webhook, name } = step as unknown as AutomationOutgoing;
  const app: Via = via === 'teams' ? 'teams' : 'slack';
  const other: Via = app === 'slack' ? 'teams' : 'slack';
  const email = { label: 'Use Email', onSelect: onEmail };
  if (connections.refused)
    return (
      <NeedCard
        view={{
          badge: '',
          title: `${APP_NAME[app]} isn’t connected yet`,
          line: `Ask the owner to connect ${APP_NAME[app]}.`,
          action: { label: '' },
        }}
        others={{ line: 'Or have an email instead.', ways: [email] }}
      />
    );
  if (connections.status === 'error')
    return (
      <div className="flex flex-col gap-2">
        <PanelNote>
          Couldn’t read which channels are connected. Check your connection and try again.
        </PanelNote>
        <Button variant="secondary" size="xs" className="self-start" onClick={connections.retry}>
          Try Again
        </Button>
      </div>
    );
  const loading = connections.status !== 'ready';
  if (!loading && channels.length === 0)
    return (
      <NeedCard
        view={{
          ...setup.needs['connection']!.view,
          title: `${APP_NAME[app]} isn’t connected yet`,
          action: { label: `Connect ${APP_NAME[app]}` },
        }}
        onAction={onConnect}
        others={{
          line: `Don’t use ${APP_NAME[app]}? ${APP_NAME[other]} works too, or have an email instead.`,
          ways: [
            {
              label: `Use ${APP_NAME[other]}`,
              onSelect: () => onStep({ ...step, via: other }),
            },
            email,
          ],
        }}
      />
    );
  const known = channels.some((w) => w.id === webhook);
  return (
    <PanelField label={question.label}>
      {(id) => (
        <PanelSelect
          id={id}
          value={webhook}
          disabled={loading}
          onChange={(e) => {
            const picked = channels.find((w) => w.id === e.target.value);
            if (picked) onStep(throughChannel(step, picked));
          }}
        >
          {loading ? <option value={webhook}>Loading channels…</option> : null}
          {!loading && !webhook ? <option value="">Pick a channel</option> : null}
          {!loading && webhook && !known ? (
            <option value={webhook}>{name ?? 'A channel'} (No Longer Here)</option>
          ) : null}
          {channels.map((w) => (
            <option key={w.id} value={w.id}>
              {`${w.name} · ${APP_NAME[w.kind as Via]}${w.pausedAt ? ' (Paused)' : ''}`}
            </option>
          ))}
        </PanelSelect>
      )}
    </PanelField>
  );
}
