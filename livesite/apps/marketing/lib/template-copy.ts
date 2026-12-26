import type { TemplatePageCopy } from '@liveworkspace/marketing-site/lib/template-pages';

// The words each site template's page carries beyond the template itself (docs/specs/019-marketing/marketing-site.md
// "Template pages"), by its id: the kind of site it makes, as people search for it (the page's h1 is "<title>
// template"), what it is for and who uses it. Written for each template, never one sentence with its name swapped in:
// a page that only repeats its title reads as thin. lib/template-pages.test.ts checks every site template has its
// words here, and that no two are the same.

/** The kind of site each template makes, in Title Case: "Bakery Website" for Harbour & Hearth. */
export const TEMPLATE_TITLES: Readonly<Record<string, string>> = {
  bakery: 'Bakery Website',
  saas: 'SaaS Website',
  architect: 'Architecture Studio Website',
  event: 'Conference Website',
  journal: 'Blog and Newsletter',
  personal: 'Personal Website',
};

export const TEMPLATE_COPY: Readonly<Record<string, TemplatePageCopy>> = {
  bakery: {
    useFor:
      'Putting a bakery, cafe or small shop online: what is on the counter today, the menu with its prices, opening hours and how to find you, notes from the kitchen, and orders taken for collection.',
    usedBy:
      'Bakers, cafe owners, delis and farm shops who want a site they can change themselves before the morning rush.',
  },
  saas: {
    useFor:
      'Launching a software product: a home page that says what it does in one line, its features, plans and prices, customer stories, the team behind it and a way to talk to a person.',
    usedBy:
      'Founders, product marketers and small software teams getting a product’s site live before launch day.',
  },
  architect: {
    useFor:
      'Showing a practice’s work: selected projects shown large, a list of earlier ones, the studio and its people, and a contact page that asks about the site and the brief.',
    usedBy:
      'Architects, interior designers, landscape studios and small design practices winning their next commission.',
  },
  event: {
    useFor:
      'Filling a conference or festival: the dates and the venue up front, the programme by track, the speakers, how to get there, and tickets at every price.',
    usedBy:
      'Conference organisers, festival teams, meetup hosts and anyone running a ticketed day.',
  },
  journal: {
    useFor:
      'Writing in public: a home page of recent letters, an archive of essays, an about page, and free and paid subscriptions to the newsletter.',
    usedBy: 'Writers, journalists, newsletter authors and anyone keeping a regular blog.',
  },
  personal: {
    useFor:
      'Being easy to hire: what you do in a sentence, selected work in depth, a CV of where you have worked, your rates and a way to get in touch.',
    usedBy:
      'Freelancers, designers, developers and people looking for their next role who want more than a profile page.',
  },
};

/** The other words a visitor might search for each template by (the hero's search), beyond its own words. */
export const TEMPLATE_SEARCH_WORDS: Readonly<Record<string, readonly string[]>> = {
  bakery: ['cafe', 'restaurant', 'shop', 'food', 'menu', 'local', 'small business', 'store'],
  saas: ['startup', 'app', 'software', 'product', 'landing', 'launch', 'company', 'pricing'],
  architect: ['portfolio', 'studio', 'agency', 'design', 'architecture', 'interior', 'company'],
  event: ['conference', 'festival', 'meetup', 'tickets', 'event', 'speakers', 'programme'],
  journal: ['blog', 'newsletter', 'writer', 'magazine', 'essays', 'articles', 'journal'],
  personal: ['cv', 'resume', 'freelance', 'portfolio', 'about me', 'personal', 'hire'],
};
