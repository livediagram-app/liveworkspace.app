import { describeAskRoute } from '@liveworkspace/api-core/testing/ask-suite';
import { vi } from 'vitest';
import { handleAsk } from './ask';
import { makeTestRouteContext } from './test-route-context';

// Whose key applies (ai-keys.md "Every AI feature honours the choice"): built-in AI unless a test says otherwise.
const keyFor = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => null));
vi.mock('@liveworkspace/auth-client/ai-key', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/auth-client/ai-key')>()),
  personAiKey: keyFor,
}));
// The index's grant on the item for the asker (020-ask "AI credits"): who pays a built-in question with Pro on.
const granted = vi.hoisted(() => ({
  level: 'edit' as string | null,
  team: null as string | null,
  asked: [] as string[],
}));
vi.mock('./plan-grant', () => ({
  resolvePlanGrant: vi.fn(async (_ctx: unknown, itemId: string) => {
    granted.asked.push(itemId);
    return granted.level
      ? { item: itemId, level: granted.level, owner: 'user_owner', team: granted.team }
      : null;
  }),
}));

// POST /api/ask over this app's mocked grant, key and room.
describeAskRoute({
  item: 'project',
  store: 'plan',
  handleAsk,
  makeTestRouteContext,
  keyFor,
  granted,
  itemWord: 'plan',
});
