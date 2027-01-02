// Builds the example sites into the modules the host carries (docs/specs/040-publishing/blueprints/host.md "Example
// sites"). Run by wrangler.toml's [build] before every dev, dry run and deploy, so they are always built by the same
// static build everyone's sites are, and nothing built is kept in the repo.
import { mkdirSync, writeFileSync } from 'node:fs';
import { EXAMPLE_SITE_NAMES } from '@livesites/api-schema/publish';
import { packExampleSite } from '@livesites/example-sites/pack';

const out = new URL('../generated/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const name of EXAMPLE_SITE_NAMES)
  writeFileSync(new URL(`${name}.txt`, out), await packExampleSite(name));
