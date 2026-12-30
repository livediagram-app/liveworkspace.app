'use client';

// One owner's key in Settings › AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"): the person's own or a
// team's for its admins. With none saved, the set-up steps; once saved, the key's card; Replace Key opens step 3 in
// place while the current key keeps working. Every change answers the whole state, handed up as it comes.

import { useState } from 'react';
import { useAccountPanelsHost } from '../host';
import { Callout } from './ai-bits';
import type { useKeyHealth } from './ai-bits';
import { KeySetup, type SaveResult } from './KeySetup';
import { SavedKey, type AfterRemoval } from './SavedKey';
import { aiKeyPath, type AiKeyState, type AiKeysAnswer, type AiProviderChoice } from './ai-keys';

type Flow = 'none' | 'setup' | 'replace';

export function KeyOwner({
  teamId,
  teamName,
  state,
  providers,
  health,
  after,
  onChanged,
  onRemoved,
  onCancelSetup,
}: {
  teamId: string | null;
  teamName: string | null;
  state: AiKeyState | null;
  providers: readonly AiProviderChoice[];
  health: ReturnType<typeof useKeyHealth>;
  after: AfterRemoval;
  onChanged: (answer: AiKeysAnswer) => void;
  onRemoved?: (provider: AiKeyState['provider']) => void;
  // Set up abandoned before any key was saved (a team's Add a Team Key).
  onCancelSetup?: () => void;
}) {
  const { request } = useAccountPanelsHost();
  const [flow, setFlow] = useState<Flow>(state ? 'none' : 'setup');
  const [error, setError] = useState<string | null>(null);
  const path = aiKeyPath(teamId);
  const ownerKey = (answer: AiKeysAnswer) =>
    teamId === null ? answer.key : (answer.teams.find((t) => t.id === teamId)?.key ?? null);

  const send = async (
    method: 'PUT' | 'PATCH' | 'DELETE',
    body?: unknown,
  ): Promise<{ ok: true; answer: AiKeysAnswer } | { ok: false; error: string }> => {
    const result = await request<AiKeysAnswer>(path, method, body);
    if (!result.ok) return { ok: false, error: result.error };
    onChanged(result.data);
    return { ok: true, answer: result.data };
  };

  const save = async (body: unknown): Promise<SaveResult> => {
    const result = await send('PUT', body);
    if (!result.ok) return result;
    // The save checked the key with its company: it works, with no second call.
    health.markWorking(ownerKey(result.answer), Date.now());
    return { ok: true };
  };

  if (flow !== 'none' || !state) {
    const replacing = flow === 'replace' && state !== null;
    return (
      <div className="space-y-4">
        {replacing ? (
          <Callout tone="info" title="Your current key keeps working">
            Until the new one is checked and saved. If the new one is refused, nothing changes.
          </Callout>
        ) : null}
        <KeySetup
          // A fresh set of steps for each start, so nothing typed is carried over.
          key={flow}
          providers={providers}
          initial={state}
          replacing={replacing}
          team={teamName}
          onSave={save}
          onCancel={replacing ? () => setFlow('none') : (onCancelSetup ?? null)}
          onDone={() => setFlow('none')}
        />
      </div>
    );
  }

  return (
    <SavedKey
      state={state}
      providers={providers}
      health={health.health}
      onCheck={() => void health.check()}
      onModel={(model) => {
        setError(null);
        void send('PATCH', { model }).then((r) => {
          if (!r.ok) setError(r.error);
        });
      }}
      onReplace={() => {
        setError(null);
        setFlow('replace');
      }}
      onRemove={async () => {
        setError(null);
        const result = await send('DELETE');
        if (!result.ok) {
          setError(result.error);
          return false;
        }
        onRemoved?.(state.provider);
        setFlow('setup');
        return true;
      }}
      after={after}
      billed={teamName ? `the team ${teamName}` : 'you'}
      error={error}
    />
  );
}
