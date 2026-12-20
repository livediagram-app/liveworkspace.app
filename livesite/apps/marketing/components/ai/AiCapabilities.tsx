import {
  lucideAppWindow,
  lucideLayoutGrid,
  lucidePenTool,
  lucideSearch,
  lucideShare2,
  lucideUndo2,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesite/ui';
import {
  AiCapabilityGrid,
  type AiCapability,
} from '@liveworkspace/marketing-site/components/ai/AiCapabilityGrid';

// What it can do (docs/specs/019-marketing/build-with-ai.md "The page" 5): the MCP's tools in plain words, as they
// join the one MCP at launch (docs/specs/005-project-roadmap/build-plan.md step 12, docs/specs/015-api/mcp-server.md
// §4); a new tool earns a card here only once it ships.
const CAPABILITIES: readonly AiCapability[] = [
  {
    icon: lucideGlyph(lucideAppWindow, 20),
    title: 'Pages',
    body: 'Lays out a site’s pages by route, at Desktop, Tablet and Phone, section by section, in the site’s own Theme.',
  },
  {
    icon: lucideGlyph(lucidePenTool, 20),
    title: 'Words',
    body: 'Writes and rewrites a page’s headings, text and buttons from the notes you give it, on the page itself.',
  },
  {
    icon: lucideGlyph(lucideLayoutGrid, 20),
    title: 'Templates',
    body: 'Starts a site from any template in the library, then fills its pages in.',
  },
  {
    icon: lucideGlyph(lucideSearch, 20),
    title: 'Find and read',
    body: 'Searches your sites and your teams’, and reads any page back as an outline and a picture.',
  },
  {
    icon: lucideGlyph(lucideShare2, 20),
    title: 'Share links',
    body: 'Turns a site into a link for your team, at the level of access you ask for.',
  },
  {
    icon: lucideGlyph(lucideUndo2, 20),
    title: 'Live, and undoable',
    body: 'Changes land on an open site as they happen, outlined so you can see them, with Undo one click away.',
  },
];

export function AiCapabilities() {
  return <AiCapabilityGrid items={CAPABILITIES} />;
}
