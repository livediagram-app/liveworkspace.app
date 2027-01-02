// The tools' client for the livedesign api over the service binding (docs/specs/015-api/mcp-server.md §2), and their
// telemetry: @liveworkspace/mcp-kit's, bound to this product's service, headers and failure labels.
import { createProductApi } from '@liveworkspace/mcp-kit/product-api';
import { AGENT_NAME_HEADER, CLIENT_HEADER, errorTypeToken } from '@livedesign/api-schema';

export { ApiError } from '@liveworkspace/mcp-kit/product-api';

export const { clientFor, apiFetch, apiJson, apiText, postTelemetry, reportApiFailure } =
  createProductApi({
    product: 'livedesign',
    agentHeaders: { client: CLIENT_HEADER, agent: AGENT_NAME_HEADER },
    errorTypeToken,
    oneTab: { noun: 'design', collection: 'designs' },
  });
