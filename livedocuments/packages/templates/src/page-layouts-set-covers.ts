// More Covers layouts (docs/specs/007-editor/pages-mode.md "Layouts"), each filed by its job:
// pure builders on the shared kit (page-layout-kit.ts), laid out in proportions of the page's
// content box so each fits every size and orientation, in the tab's theme. The builders live in
// page-layouts-set-covers-docs.ts (document fronts) and page-layouts-set-covers-print.ts (print
// fronts), on the parts in page-layouts-set-covers-parts.ts.
import type { PageLayout } from './page-layouts';
import {
  buildCaseStudyCover,
  buildContents,
  buildProposalCover,
  buildReportCover,
} from './page-layouts-set-covers-docs';
import {
  buildBookCover,
  buildCertificate,
  buildMagazineCover,
  buildNewsletterFront,
} from './page-layouts-set-covers-print';

export type CoversSetLayoutId =
  | 'report-cover'
  | 'magazine-cover'
  | 'book-cover'
  | 'proposal-cover'
  | 'case-study-cover'
  | 'newsletter-front'
  | 'contents'
  | 'certificate';

export const COVERS_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'report-cover',
    category: 'intro',
    label: 'Report Cover',
    description: 'A huge year, the report title, a picture and three headline figures',
    whenToUse:
      'The cover of a yearly or quarterly report, with the year and three headline results; not for a single topic.',
    build: buildReportCover,
  },
  {
    id: 'magazine-cover',
    category: 'intro',
    label: 'Magazine Cover',
    description: 'A masthead, an issue strip, cover lines beside a picture and the cover story',
    whenToUse:
      'A magazine-style front for a newsletter or zine with several stories to tease; needs a strong picture.',
    build: buildMagazineCover,
  },
  {
    id: 'book-cover',
    category: 'intro',
    label: 'Book Cover',
    description: 'A framed jacket: author, title, ornament, round artwork, a blurb and the press',
    whenToUse:
      'The jacket of a book, guide or long read: title, author and a line of praise; not for business reports.',
    build: buildBookCover,
  },
  {
    id: 'proposal-cover',
    category: 'intro',
    label: 'Proposal Cover',
    description: 'A logo, the proposal title and who it is for, by whom, when and its reference',
    whenToUse:
      'The first page of a proposal, quote or bid: who it is for, from whom, when and its reference number.',
    build: buildProposalCover,
  },
  {
    id: 'case-study-cover',
    category: 'intro',
    label: 'Case Study',
    description: 'An outcome headline, a picture, a client quote and three results',
    whenToUse:
      'The front of a customer case study: the outcome as the headline, the client in their words and three results.',
    build: buildCaseStudyCover,
  },
  {
    id: 'newsletter-front',
    category: 'intro',
    label: 'Newsletter',
    description: 'A masthead and dateline, the lead story with its picture and In this issue',
    whenToUse:
      'The front page of a team or customer newsletter: the lead story and what else is in this issue.',
    build: buildNewsletterFront,
  },
  {
    id: 'contents',
    category: 'agenda',
    label: 'Contents',
    description: 'Six numbered chapters, a note and a page number each',
    whenToUse:
      'A table of contents for a report or guide: numbered chapters with a page number each.',
    build: buildContents,
  },
  {
    id: 'certificate',
    category: 'design',
    label: 'Certificate',
    description: 'A framed award: who it is for, why, two signature lines and a seal',
    whenToUse: 'A framed award with who it is for, why, signatures and a seal.',
    build: buildCertificate,
  },
];
