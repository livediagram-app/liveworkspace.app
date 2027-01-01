# liveworkspace for Claude

Make and change your liveworkspace work from Claude: diagrams in livediagram, slide decks, articles and
infographics in livedocuments, boards, sheets, dashboards and forms in liveplanner, logos and wireframes in
livedesign, websites in livesites, your team's knowledgebases in liveknowledge, and private notes on the people you
manage in livemanage. Ask in your own words ("draw our checkout flow", "turn
this retro board into a write-up", "what does our handbook say about leave?") and Claude finds, reads, creates and
edits the items in your account.

## What is in it

- **The liveworkspace connector.** The plugin connects Claude to one MCP server, `https://mcp.liveworkspace.app/mcp`,
  the same server as the liveworkspace connector in Claude's directory. It holds every app's tools behind one
  sign-in.
- **Skills.** Eight skills teach Claude how to use those tools well: one for the connection as a whole (refs, finding
  tools, picking the right app, work across apps, care with sharing and deleting) and one each for diagrams, docs,
  plans, designs, websites, knowledgebases and people. They add workflows and judgement, and send Claude to the server's own guidance
  for the details, so they stay right as the tools change.

## Signing in and what is sent

The first time Claude uses a liveworkspace tool, you sign in to liveworkspace in your browser and choose which apps
this connection may reach. Claude receives a short-lived token of its own; your password never reaches it, and you
can revoke the connection at any time in liveworkspace's Settings, under API Tokens.

When you ask for something, Claude sends the tool calls it needs (what to find, the items to read, the content to
write) to `mcp.liveworkspace.app`, which reads and changes your items in liveworkspace as you, within what you allowed.
Nothing goes anywhere else: the plugin runs no code on your computer, has no hooks or scripts, and stores nothing.
What liveworkspace keeps and why is in its privacy policy, https://www.liveworkspace.app/privacy, under "Connected AI
tools".

## Links

- How to connect, and what each app's tools do: https://www.liveworkspace.app/help/account-and-data/connect-ai-mcp/
- Help and contact: https://www.liveworkspace.app/help/contact/
- Terms: https://www.liveworkspace.app/terms
- Source: https://github.com/livediagram-app/liveworkspace.app/tree/main/liveworkspace/claude-plugin

Licensed under the MIT License (see LICENSE).
