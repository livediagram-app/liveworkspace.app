// Publishes a site template into the host Worker's local state, through the real publish (pictures, Theme fonts, the
// static build, its checks, the upload and the live pointer), so `corepack pnpm --filter @livesites/host dev` serves it
// at http://localhost:3700/live/<name>, through the local router (docs/specs/040-publishing/hosting.md "Local development").
//   node --import ../../../scripts/ts-source-hooks.mjs scripts/publish-local.ts [template] [name] [--connected]
// With --connected, the site gains a Journal, Help pages, a Classes form and a Work gallery, read from the fixed
// sources (docs/specs/050-connected-content), as a publish with connected content runs.
// The site's content sits in an in-memory SQLite database, as the tests keep it; the bucket and KV are the host's
// own local ones (wrangler's platform proxy over the api's own local state, .wrangler/state). Fonts are fetched from Google Fonts.
import { getPlatformProxy } from 'wrangler';
import { buildSiteFromTemplate, SITE_TEMPLATES } from '@livesites/templates/site';
import { sqliteD1 } from '../src/test-sqlite-d1';
import { RegistryCore } from '../src/publish/registry-core';
import { nodeRegistrySql } from '../src/publish/testing';
import { publishSite, publishStatus, type RegistryApi } from '../src/publish/publish-service';
import { fixturePicture, fixtureReader } from '@liveworkspace/connected-content';
import { withConnectedSections } from './connected-fixture-site';

const connected = process.argv.includes('--connected');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const templateId = args[0] ?? 'bakery';
const template = SITE_TEMPLATES.find((t) => t.id === templateId);
if (!template) {
  console.error(`No template ${templateId}. One of: ${SITE_TEMPLATES.map((t) => t.id).join(', ')}`);
  process.exit(1);
}
const name = args[1] ?? templateId;
const siteId = `local-${templateId}`;

const proxy = await getPlatformProxy<{ SITES_BUCKET: R2Bucket; SITES_KV: KVNamespace }>({
  configPath: new URL('../../host/wrangler.toml', import.meta.url).pathname,
  persist: { path: new URL('../.wrangler/state/v3', import.meta.url).pathname },
});

try {
  const made = buildSiteFromTemplate(template);
  const site = connected ? withConnectedSections(made) : made;
  const { env, sql } = sqliteD1();
  sql.exec(
    `INSERT INTO site (id, saved_at, created_at, name, owner_id) VALUES ('${siteId}', 1, 1, 'Local', 'user_local')`,
  );
  sql
    .prepare('INSERT INTO tabs (id, name, data, updated_at) VALUES (?, ?, ?, 1)')
    .run('t1', 'Site', JSON.stringify({ id: 't1', name: 'Site', elements: [], site }));
  sql
    .prepare('INSERT INTO site_tabs (site_id, tab_id, order_index, added_at) VALUES (?, ?, 0, 1)')
    .run(siteId, 't1');

  // The registry's SQLite is in memory too: each run claims the name afresh, and its KV writes land in the host's.
  const core = new RegistryCore(nodeRegistrySql(), proxy.env.SITES_KV, 'livesites.app', Date.now);
  const registry: RegistryApi = {
    site: async (id) => core.site(id),
    siteOfHost: async (h) => core.siteOfHost(h),
    checkName: async (n, id) => core.checkName(n, id),
    goLive: (i) => core.goLive(i),
    unpublish: (id) => core.unpublish(id),
    changeName: (id, n) => core.changeName(id, n),
    setDomain: (id, d) => core.setDomain(id, d),
    updateDomain: (id, u) => core.updateDomain(id, u),
    removeDomain: (id) => core.removeDomain(id),
    setBadge: async (id, show) => core.setBadge(id, show),
    trash: (id) => core.trash(id),
    untrash: (id) => core.untrash(id),
    unverifiedDomains: async (before, limit) => core.unverifiedDomains(before, limit),
    releaseDomain: (id, h) => core.releaseDomain(id, h),
  };

  const pc = {
    db: env.SITE_DB,
    bucket: proxy.env.SITES_BUCKET,
    registry,
    siteId,
    sitesDomain: 'livesites.app',
    appOrigin: 'http://localhost:3700',
    owner: 'user_local',
    pro: null,
    now: Date.now,
    fetch: globalThis.fetch.bind(globalThis),
    pictures: {
      // The fixed sources' pictures (an article's writing), as the media service would answer them.
      media: async (id: string) => {
        const bytes = connected ? await fixturePicture(id) : null;
        return bytes ? { owner: 'user_local', bytes } : null;
      },
      owners: new Set(['user_local']),
      placed: new Set<string>(),
    },
    ownOrigins: [],
    connected: connected ? fixtureReader() : null,
  };
  const done = await publishSite(pc, { name, by: 'user_local', byName: 'Local' }, (e) => {
    if (e.type === 'step') console.log(`${e.step}: ${e.detail}`);
  });
  for (const w of done.warnings) console.log(`warning: ${w.message}`);
  const status = await publishStatus(pc, {
    can: { publish: true, manage: true, signedIn: true },
    customDomainsAvailable: false,
    siteName: template.name,
  });
  console.log(`Live at ${status.address?.url}`);
  for (const p of status.liveBuild?.speed ?? [])
    console.log(
      `${p.route}: ${p.bytes} bytes, LCP ~${p.lcpMs} ms, CLS ${p.cls}, ${p.imageCount} pictures`,
    );
} finally {
  await proxy.dispose();
}
