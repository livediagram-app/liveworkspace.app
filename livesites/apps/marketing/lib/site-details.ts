// The site details grid's words (docs/specs/019-marketing/marketing-site.md "Brought up to the other apps'
// standard"): the parts of a site people ask about before they start, each true today and each linking to where it
// is explained. Data only, so it tests without rendering.

export type SiteDetailId = 'contact' | 'preview' | 'domain' | 'comments' | 'agents' | 'shuffle';

export type SiteDetail = {
  id: SiteDetailId;
  title: string;
  line: string;
  href: string;
  /** The link's words, naming where it goes. */
  more: string;
};

export const SITE_DETAILS: readonly SiteDetail[] = [
  {
    id: 'contact',
    title: 'Contact forms that reach you',
    line: 'Add a Contact section and every answer is emailed to you, with Reply-To set to the visitor. Send them to a plan, Slack or someone else as well, and find them all in Enquiries. Spam traps and rate limits come with it.',
    href: '/help/site/section-library/',
    more: 'How the Contact section works',
  },
  {
    id: 'preview',
    title: 'Preview before anyone sees it',
    line: 'Preview opens the unpublished draft as the published site will draw it. Links click through, the phone menu opens, and forms send nothing while you try them.',
    href: '/help/publishing/publish-your-site/',
    more: 'How Preview works',
  },
  {
    id: 'domain',
    title: 'Your own domain',
    line: 'Every site is live at livesites.app/live/<name> for free. With Pro, point your own domain at it and HTTPS is set up for you, with any DNS mistake named in plain words.',
    href: '/help/publishing/custom-domains/',
    more: 'How custom domains work',
  },
  {
    id: 'comments',
    title: 'Comments on anything',
    line: 'Leave a comment on any section, mention a teammate and they hear about it, or assign it as an action. Each thread stays with the section it is about, one press from the email.',
    href: '/help/collaboration/comments/',
    more: 'How comments work',
  },
  {
    id: 'agents',
    title: 'Agents over MCP',
    line: 'Connect Claude or any MCP client and it can find, read, make and edit your sites, on a token you can keep read-only or revoke at any time.',
    href: '/ai',
    more: 'Set up Build with AI',
  },
  {
    id: 'shuffle',
    title: 'Shuffle for a fresh look',
    line: 'Lock the colours you love and press Shuffle for a fresh take around them, or Remix through six at once. The contrast check keeps every word readable, and Undo takes you straight back.',
    href: '/help/site/style/',
    more: 'How Style works',
  },
];
