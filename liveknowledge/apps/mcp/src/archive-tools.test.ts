// archive_document, unarchive_document and find_documents's `archived` (docs/specs/015-api/mcp-server.md "Archived"): the suite every
// product's MCP runs, over this one's tools.
import { describeArchiveTools } from '@liveworkspace/mcp-kit/testing/archive-tools-suite';
import { registerTools } from './tools';

describeArchiveTools({ registerTools, noun: 'document', collection: 'documents' });
