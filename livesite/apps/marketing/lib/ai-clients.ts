// The Build with AI page's clients and starter prompts (docs/specs/019-marketing/build-with-ai.md "The clients").
// One address, MCP_URL, feeds every snippet, so the page can never show two. It is liveworkspace's one MCP, one
// connection for every liveworkspace app (liveworkspace/docs/specs/021-mcp/mcp.md): a build set with
// NEXT_PUBLIC_MCP_ORIGIN (staging, local dev) shows its own, never the hosted one. The client list is
// @liveworkspace/marketing-site's, bound to this product; the starter prompts are livesite's own.

import { mcpEndpoint, resolveMcpOrigin } from '@livesite/api-schema';
import {
  aiClients,
  type AiProduct,
  type StarterPrompt,
} from '@liveworkspace/marketing-site/lib/ai-clients';

export const MCP_URL = mcpEndpoint(resolveMcpOrigin(process.env.NEXT_PUBLIC_MCP_ORIGIN));

export const AI_PRODUCT: AiProduct = {
  name: 'livesite',
  mcpUrl: MCP_URL,
};

export const AI_CLIENTS = aiClients(AI_PRODUCT);

// Each maps to an MCP tool that joins the one MCP at launch (docs/specs/015-api/mcp-server.md §4, build plan step 12):
// changing a site's pages, create_item from a template, find_items + read_item, share_item.
export const STARTER_PROMPTS: readonly StarterPrompt[] = [
  {
    title: 'Lay out a site',
    prompt:
      'Lay out a livesite site for our product: a home page, pricing and a contact page, each at desktop, tablet and phone.',
  },
  {
    title: 'Write the words',
    prompt:
      'Rewrite the hero and the three feature cards on my livesite home page from the notes I paste below, in plain British English.',
  },
  {
    title: 'Add a page',
    prompt:
      'Add an About page to my livesite site at /about, with our story, the team and a way to get in touch, in the site’s own Theme.',
  },
  {
    title: 'Start from a template',
    prompt:
      'Start a livesite site from the template that suits an event, fill it in from the notes I paste below, and share a link I can send.',
  },
  {
    title: 'Find and improve',
    prompt:
      'Find my livesite site for the bakery, show me its home page, and suggest three ways to make it clearer. Make the changes once I agree.',
  },
];
