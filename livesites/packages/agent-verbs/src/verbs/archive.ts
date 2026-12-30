// `site archive` and `site unarchive` (docs/specs/015-api/cli.md "Commands"): the shared Archived verbs
// (@liveworkspace/agent-verbs/verbs/archive) over this product's addressing and libraries.
import { createArchiveVerbs } from '@liveworkspace/agent-verbs/verbs/archive';
import { AGENT_PRODUCT } from '../agent-product';
import { resolveSite } from '../addressing';
import { readLibraries, searchSites } from '../find-sites';

export const { archive: siteArchive, unarchive: siteUnarchive } = createArchiveVerbs({
  product: AGENT_PRODUCT,
  arg: 'site',
  resolveFile: resolveSite,
  searchFiles: searchSites,
  readLibraries,
});
