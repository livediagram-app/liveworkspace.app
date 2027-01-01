// The image tools and a space's gallery (liveworkspace/docs/specs/021-mcp/mcp.md "Whose gallery a picture is in", Work
// Tracker 2141): the suite every product's MCP runs, over this one's tools.
import { describeImageSpaces } from '@liveworkspace/mcp-kit/testing/image-spaces-suite';
import { vi } from 'vitest';
import { registerTools } from './tools';

// resvg's wasm does not load here.
vi.mock('@liveworkspace/mcp-kit/render', () => ({ svgToPngBase64: async () => 'cG5n' }));

describeImageSpaces({ registerTools, noun: 'document', placesImages: true });
