import { BuildWithAi } from '@liveworkspace/marketing-site/components/ai/BuildWithAi';
import { AiCapabilities } from '@/components/ai/AiCapabilities';
import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { AssistantsScene } from '@/components/scene/assistants';
import { AI_CLIENTS, AI_PRODUCT, STARTER_PROMPTS } from '@/lib/ai-clients';
import { pageMetadata } from '@/site';

// livemanage/docs/specs/019-marketing/build-with-ai.md

export const metadata = pageMetadata({
  title: 'Build with AI · livemanage',
  description:
    'Connect Claude, ChatGPT, Cursor or any MCP client to livemanage in a minute, then ask it to write up a catchup or find what is still open.',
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
            Connect the AI tool you already use, then ask it to write up a catchup, find what is
            still open or remind you what you said last time. What it adds is marked with its name.
            Set up takes about a minute.
          </>
        }
        ask="a draft catchup, or everything still open"
        art={<AssistantsScene />}
        capabilities={<AiCapabilities />}
        capabilitiesTitle="Everything in a person’s file"
        controlLead={
          <>
            Your assistant has your access and never more. It can&apos;t send the summary email,
            share a person or mark a part to share. What it reads goes to the AI tool you connected,
            under that tool&apos;s own terms, so connect one you trust with notes about people.
          </>
        }
      />
      <Footer />
    </>
  );
}
