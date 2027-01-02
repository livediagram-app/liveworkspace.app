import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ArtState } from './frame';
import { ToolsPhone } from './tools';

// The welcome's Assistant and CLI art (liveworkspace/docs/specs/003-accounts/onboarding.md): the assistant's bubble
// names the work of every app its connector reaches.

describe('the assistant bubble before connecting', () => {
  it('names each app the connector reaches, livesites among them', () => {
    const me = { tools: { mcp: false, cli: false } } as ArtState;
    const text = renderToStaticMarkup(<ToolsPhone me={me} />)
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ');
    expect(text).toContain(
      'your diagrams, plans, documents, designs, knowledgebases, sites and people.',
    );
  });
});
