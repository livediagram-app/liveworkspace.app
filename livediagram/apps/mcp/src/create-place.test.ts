// create_document's `folder` and `space` (liveworkspace/docs/specs/021-mcp/mcp.md "Folders and moving"): the suite every
// product's MCP runs, over this one's tools.
import { describeCreatePlace } from '@liveworkspace/mcp-kit/testing/create-place-suite';
import { vi } from 'vitest';
import { registerTools } from './tools';

// tools.ts reaches the resvg renderer through ./image-result, which plain node cannot load (tools.test.ts).
vi.mock('./image-result', () => ({
  imageResult: (value: Record<string, unknown>) => ({
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  }),
}));

describeCreatePlace({
  registerTools,
  noun: 'document',
  collection: 'documents',
  ways: [{ tabs: [{ name: 'Tab', elements: [] }] }],
});
