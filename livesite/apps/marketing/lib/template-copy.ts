import type { TemplatePageCopy } from '@liveworkspace/marketing-site/lib/template-pages';

// What each listed template is for and who uses it, for its page at /templates/<kind> (docs/specs/019-marketing/
// marketing-site.md "Template pages"). Written for each template, never one sentence with its name swapped in: a page
// that only repeats its title reads as thin. lib/template-pages.test.ts checks every listed template has its words
// here, and that no two are the same.
export const TEMPLATE_COPY: Readonly<Record<string, TemplatePageCopy>> = {
  'wireframe-website': {
    useFor: 'Laying out a product website before it is built: a landing page, pricing and sign in.',
    usedBy: 'Web designers, marketers planning a site and agencies scoping a build.',
  },
  'wireframe-launch-site': {
    useFor:
      'Clicking through a launch site before it goes live: landing, pricing, sign up, verification and the first page, all linked.',
    usedBy: 'Founders preparing a launch, product designers and growth marketers.',
  },
  'wireframe-company-site': {
    useFor:
      'Planning a company site’s home, team, help and contact pages before the visual design starts.',
    usedBy: 'Small businesses, web agencies and marketing teams redoing their site.',
  },
  'wireframe-online-store': {
    useFor:
      'Planning an online store’s pages, from the shop and a product to the cart and checkout.',
    usedBy: 'Ecommerce founders, web designers and agencies building stores.',
  },
  'wireframe-portfolio': {
    useFor:
      'Showing your work as a site: a home page, a gallery of projects, a case study and a way to get in touch.',
    usedBy: 'Designers, photographers, illustrators and studios looking for their next client.',
  },
  'wireframe-event-site': {
    useFor:
      'Putting an event online: the line-up of speakers, ticket prices and a page to register, linked from the home page.',
    usedBy: 'Conference organisers, meetup hosts and teams running a launch day.',
  },
  'wireframe-blog': {
    useFor: 'Laying out a blog with its latest posts, an article page and a contact page.',
    usedBy: 'Writers starting a blog, web designers and content teams.',
  },
};
