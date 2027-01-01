// archive_document, unarchive_document and find_documents's `archived` (docs/specs/015-api/mcp-server.md "Archived"): the suite every
// product's MCP runs, over this one's tools.
import { describeArchiveTools } from '@liveworkspace/mcp-kit/testing/archive-tools-suite';
import { vi } from 'vitest';
import { registerTools } from './tools';

// tools.ts reaches the resvg renderer through ./image-result, which plain node cannot load (tools.test.ts).
vi.mock('./image-result', () => ({
  imageResult: () => ({ content: [{ type: 'text', text: 'stub image' }] }),
}));

describeArchiveTools({ registerTools, noun: 'document', collection: 'documents' });
