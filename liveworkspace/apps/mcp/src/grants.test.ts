// Per-app consent's record (liveworkspace/docs/specs/021-mcp/mcp.md "Sign-in and per-app consent"): the apps served are
// the apps offered, a record never widens, and a refusal says whether an app was cleared or never offered.
import { describe, expect, it } from 'vitest';
import { MCP_APPS } from '@liveworkspace/api-kit/mcp-apps';
import { APPS, type AppId } from './apps';
import { allowedApps, grantOf, keepGrant, refusalWords } from './grants';

function memoryKV(): { kv: KVNamespace; stored: Map<string, string> } {
  const stored = new Map<string, string>();
  const kv = {
    get: async (key: string) => JSON.parse(stored.get(key) ?? 'null') as unknown,
    put: async (key: string, value: string) => void stored.set(key, value),
  } as unknown as KVNamespace;
  return { kv, stored };
}

const FIRST_FIVE = MCP_APPS.filter((app) => app !== 'livesites');
const site = APPS.find((spec) => spec.app === 'livesites')!;
const plan = APPS.find((spec) => spec.app === 'liveplanner')!;
const names = (apps: readonly { app: AppId }[]) => apps.map((spec) => spec.app);

// Each test names its own token: what a token may reach is kept in memory for a minute.
describe('what a connection may reach', () => {
  it('serves exactly the apps the approval page offers', () => {
    expect(names(APPS)).toEqual([...MCP_APPS]);
  });

  it('reaches every app when all were ticked, livesites included, and keeps no record', async () => {
    const { kv, stored } = memoryKV();
    await keepGrant(kv, 'all', MCP_APPS, MCP_APPS);
    expect(stored.size).toBe(0);
    expect(names(await allowedApps(kv, 'all'))).toEqual([...MCP_APPS]);
  });

  it('keeps a cleared app away, and says it was left unticked', async () => {
    const { kv } = memoryKV();
    await keepGrant(kv, 'cleared', FIRST_FIVE, MCP_APPS);
    const grant = await grantOf(kv, 'cleared');
    expect(names(grant.allowed)).toEqual(FIRST_FIVE);
    expect(refusalWords(site, grant.notOffered)).toBe(
      'This connection may not reach site items: livesites was left unticked when it was approved. Connect again and tick livesites.',
    );
  });

  it('never widens a connection approved before livesites was offered, and says that is why', async () => {
    const { kv, stored } = memoryKV();
    // As a page from before the fix sent it: the ticks, and nothing about what it offered.
    await keepGrant(kv, 'before', FIRST_FIVE);
    expect([...stored.values()]).toEqual([JSON.stringify(FIRST_FIVE)]);
    const grant = await grantOf(kv, 'before');
    expect(names(grant.allowed)).toEqual(FIRST_FIVE);
    expect(refusalWords(site, grant.notOffered)).toBe(
      'This connection may not reach site items: it was approved before livesites was offered. Connect again to add livesites.',
    );
    // Approving again mints a new token, which reaches it; the earlier one stays as it was.
    await keepGrant(kv, 'again', MCP_APPS, MCP_APPS);
    expect(names(await allowedApps(kv, 'again'))).toContain('livesites');
    expect(names(await allowedApps(kv, 'before'))).toEqual(FIRST_FIVE);
  });

  it('reads an app every page has offered as cleared in a record from before the marks', async () => {
    const { kv } = memoryKV();
    await keepGrant(kv, 'narrow', ['livediagram']);
    const { allowed, notOffered } = await grantOf(kv, 'narrow');
    expect(names(allowed)).toEqual(['livediagram']);
    expect([...notOffered]).toEqual(['livesites', 'livepeople']);
    expect(refusalWords(plan, notOffered)).toContain('liveplanner was left unticked');
  });

  it('allows only what was ticked, whatever else the page says it offered', async () => {
    const { kv } = memoryKV();
    await keepGrant(kv, 'odd', ['livediagram', '!livesites', 'nonsense', 7], ['livesites', null]);
    const { allowed, notOffered } = await grantOf(kv, 'odd');
    expect(names(allowed)).toEqual(['livediagram']);
    expect([...notOffered]).toEqual(['livepeople']);
  });
});
