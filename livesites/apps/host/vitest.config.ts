import { defineProject } from '@liveworkspace/vitest-config';

// The example sites' modules are written by wrangler's build (wrangler.toml [build]), so a test run has none on disk:
// each is built here from the same documents, by the same function, as it is imported.
const GENERATED = /\/generated\/([a-z]+)\.txt$/;
const exampleSites = {
  name: 'example-sites',
  enforce: 'pre' as const,
  resolveId: (id: string) => {
    const name = GENERATED.exec(id)?.[1];
    return name ? `\0example-site:${name}` : null;
  },
  load: (id: string) => {
    const name = /^\0example-site:([a-z]+)$/.exec(id)?.[1];
    return name
      ? `import { packExampleSite } from '@livesites/example-sites/pack';\nexport default await packExampleSite('${name}');`
      : null;
  },
};

export default defineProject({ plugins: [exampleSites] });
