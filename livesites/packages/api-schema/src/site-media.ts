// What a pasted link is, `GET /api/site-media?url=` (docs/specs/030-site/video-and-embeds.md "In the editor"): a video,
// a website that may be shown in a frame or one that refuses, one of our own files, or a page that gets a link card.
// Its fields are the site model's (`SiteVideo`, `SiteEmbed`), so the editor writes them as they come.

export type FoundVideo = {
  url: string;
  title?: string;
  poster?: string;
  length?: number;
  start?: number;
};
export type FoundPage = { url: string; title?: string; line?: string; poster?: string };

export type SiteMediaFound =
  | { kind: 'video'; provider: 'youtube' | 'vimeo' | 'file'; video: FoundVideo; gone?: true }
  // `refuses`: it doesn't let other sites show it, so a link card is offered.
  | { kind: 'website'; page: FoundPage; domain: string; refuses?: true }
  // One of our own files: by its share link's code, or by its own address.
  | { kind: 'file'; app: string; code?: string; itemId?: string }
  // A livehuddle Space, or another page of ours: a link card.
  | { kind: 'card'; page: FoundPage; domain: string };

export type SiteMediaAnswer = { found: SiteMediaFound } | { error: string; message: string };

export const SITE_MEDIA_WORDS = {
  notALink: 'Paste a whole web address, starting with https://.',
  notAllowed: "That address can't be embedded. Use a public website's.",
  lookalike: 'That website looks like it belongs to another company, so it can’t be embedded.',
  gone: "That video isn't available. It may have been removed or made private.",
  unreachable: "That website didn't answer. Check the address, or try again.",
} as const;
