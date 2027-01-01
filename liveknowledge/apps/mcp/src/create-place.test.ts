// create_document's `folder` and `space` (liveworkspace/docs/specs/021-mcp/mcp.md "Folders and moving"): the suite every
// product's MCP runs, over this one's tools.
import { describeCreatePlace } from '@liveworkspace/mcp-kit/testing/create-place-suite';
import { registerTools } from './tools';

describeCreatePlace({
  registerTools,
  noun: 'document',
  collection: 'documents',
  ways: [{}],
});
