import {
  aiClients,
  type AiProduct,
  type StarterPrompt,
} from '@liveworkspace/marketing-site/lib/ai-clients';
import { mcpEndpoint, resolveOneMcpOrigin } from '@liveworkspace/api-schema/mcp-origin';

// liveworkspace's one MCP: a staging or local build shows its own address, never the hosted one.
export const MCP_URL = mcpEndpoint(resolveOneMcpOrigin(process.env.NEXT_PUBLIC_MCP_ORIGIN));

export const AI_PRODUCT: AiProduct = { name: 'livepeople', mcpUrl: MCP_URL };
export const AI_CLIENTS = aiClients(AI_PRODUCT);

export const STARTER_PROMPTS: readonly StarterPrompt[] = [
  {
    title: 'Write up a catchup',
    prompt:
      'Write up today’s catchup with Priya in livepeople from the notes I paste below, with the actions we agreed, and leave it as a draft for me to finish.',
  },
  {
    title: 'Get ready for one',
    prompt:
      'I have a catchup with Priya in ten minutes. From livepeople, tell me what we said last time, what is still open and what I wanted to bring up.',
  },
  {
    title: 'See what I owe people',
    prompt:
      'List every open action assigned to me in livepeople, across everyone, soonest due date first.',
  },
  {
    title: 'Note a good moment',
    prompt:
      'Add a good performance entry to Owen’s file in livepeople, dated yesterday: he spotted the billing problem before any customer did.',
  },
  {
    title: 'Gather for a review',
    prompt:
      'Read Priya’s records in livepeople from July to December and list what went well and what didn’t, with dates. Don’t write the review or suggest a rating.',
  },
];
