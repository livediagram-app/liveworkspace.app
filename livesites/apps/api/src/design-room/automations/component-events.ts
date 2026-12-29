// A token's write to a main component is Agent Made Changes (docs/specs/013-workspace/automations.md "Triggers of its
// own"; blueprint automations.md "Event call sites"), once per write, queued where a main changes: the component
// routes (routes/component-routes.ts). livesites has no Component Changed: a site's components live in its site and
// change with its tab. Nothing is read unless a rule that is on hears the kind: one Set lookup.
import type { DesignComponent } from '@livesites/design';
import { AGENT_CHANGED_EVENT } from '@liveworkspace/automations/item';
import { hearsEvent, queueAgentChanged } from '@liveworkspace/automations/room';
import type { AutomationPerson } from '@liveworkspace/automations';
import type { DesignEnv } from '../../types';

// The write as its route knows it: the main as stored, whoever wrote it, and the token they wrote through.
type ComponentWrite = {
  main: Pick<DesignComponent, 'id' | 'updatedAt'>;
  author: () => Promise<AutomationPerson>;
  token: { name?: string | null } | null;
};

/** Agent Made Changes for a token's stored write to a main, for the rules that hear it. */
export async function queueComponentAgentChanged(
  env: DesignEnv,
  write: ComponentWrite,
): Promise<void> {
  if (write.token === null || !hearsEvent(env, AGENT_CHANGED_EVENT)) return;
  const author = await write.author();
  // One write, one key: the main and the time it was stored at (every stored write moves `updatedAt`).
  const key = `component:${write.main.id}:${write.main.updatedAt}`;
  queueAgentChanged(env, { key, author, tokenName: write.token.name ?? null });
}
