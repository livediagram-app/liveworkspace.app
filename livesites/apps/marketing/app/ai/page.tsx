import { pageMetadata } from '@livesites/ui';
import { BuildWithAi } from '@liveworkspace/marketing-site/components/ai/BuildWithAi';

import { AiCapabilities } from '@/components/ai/AiCapabilities';
import { AiChatArt } from '@/components/ai/AiChatArt';
import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { AI_CLIENTS, AI_PRODUCT, STARTER_PROMPTS } from '@/lib/ai-clients';

// Build with AI (docs/specs/019-marketing/build-with-ai.md): from "I use an AI tool" to "it just laid out a site in
// livesites" in the fewest steps. The page is @liveworkspace/marketing-site's BuildWithAi; this route hands it this product's clients, prompts, art and words.

export const metadata = pageMetadata({
  title: 'Build with AI · livesites',
  description:
    'Connect Claude, ChatGPT, Cursor, VS Code or any MCP client to livesites in a minute, then ask your AI to lay out and fill your site’s pages.',
  path: '/ai',
});

export default function BuildWithAiPage() {
  return (
    <>
      <BreadcrumbJsonLd name="Build with AI" path="/ai" />
      <Header surface="Ai" />
      <BuildWithAi
        helpGuide="/help/account-and-data/connect-ai-mcp/"
        {...AI_PRODUCT}
        clients={AI_CLIENTS}
        prompts={STARTER_PROMPTS}
        heroLede={
          <>
            Connect the AI tool you already use, then ask it to lay out a site, add a page or write
            its words. It lands in your account at every breakpoint, ready to edit together. Set up
            takes about a minute.
          </>
        }
        ask="a site’s pages and words"
        art={<AiChatArt />}
        capabilities={<AiCapabilities />}
        controlLead={
          <>
            Connecting needs a free livesites account, so your AI&apos;s work is saved to you. The
            editor itself never needs one.
          </>
        }
      />
      <Footer />
    </>
  );
}
