// The tools' client for the liveknowledge api over the service binding (docs/specs/015-api/mcp-server.md §2), and their
// telemetry: @liveworkspace/mcp-kit's, bound to this product's service, headers and failure labels.
import { createProductApi } from '@liveworkspace/mcp-kit/product-api';
import { errorTypeToken } from '@liveknowledge/api-schema';
import { MCP_AGENT_HEADERS } from './agent-name';

export { ApiError } from '@liveworkspace/mcp-kit/product-api';

export const { clientFor, apiFetch, apiJson, apiText, postTelemetry, reportApiFailure } =
  createProductApi({
    product: 'liveknowledge',
    agentHeaders: MCP_AGENT_HEADERS,
    errorTypeToken,
    oneTab: { noun: 'document', collection: 'documents' },
  });
