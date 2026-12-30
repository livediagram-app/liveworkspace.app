import { describeCommandsTable } from '@liveworkspace/cli-kit/testing/suites/commands-table';
import { route } from './route';

// The spec's command table against this CLI's verbs (docs/specs/015-api/cli.md "Commands").
describeCommandsTable({
  route,
  spec: new URL('../../../../docs/specs/015-api/cli.md', import.meta.url),
  // Its table names switches turned off.
  negated: true,
});
