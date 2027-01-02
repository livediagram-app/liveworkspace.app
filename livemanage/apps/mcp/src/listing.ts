// How livemanage's MCP is listed: its `initialize` serverInfo and its server card.
import { mcpListing } from '@liveworkspace/mcp-kit/listing';

export const LISTING = mcpListing({
  product: 'livemanage',
  description:
    'Private notes on the people you work with: catchups, actions, performance, reminders and reviews.',
  version: '0.1.0',
});
