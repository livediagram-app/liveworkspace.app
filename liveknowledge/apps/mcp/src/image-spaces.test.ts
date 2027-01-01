// The image tools and a space's gallery (liveworkspace/docs/specs/021-mcp/mcp.md "Whose gallery a picture is in", Work
// Tracker 2141): the suite every product's MCP runs, over this one's tools.
import { describeImageSpaces } from '@liveworkspace/mcp-kit/testing/image-spaces-suite';
import { registerTools } from './tools';

describeImageSpaces({ registerTools, noun: 'document', placesImages: false });
