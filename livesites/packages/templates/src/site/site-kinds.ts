// What kind of site each template makes (docs/specs/013-workspace/automations.md "Which come first"): its category, and
// the plain name people give such a site, as "Suggested for a Bakery" says it. A table of its own, as the templates
// themselves are far too heavy for two words each; site-kinds.test.ts holds it to them.

export type SiteKindOf = { kind: string; name: string };

const of = (kind: string, names: Readonly<Record<string, string>>): [string, SiteKindOf][] =>
  Object.entries(names).map(([id, name]) => [id, { kind, name }]);

const KINDS: ReadonlyMap<string, SiteKindOf> = new Map([
  ...of('food-drink', {
    bakery: 'Bakery',
    catering: 'Caterer',
    'cocktail-bar': 'Cocktail Bar',
    'food-truck': 'Food Truck',
    pub: 'Village Pub',
    restaurant: 'Restaurant',
  }),
  ...of('local-services', {
    barber: 'Barbershop',
    builder: 'Builder',
    cleaning: 'Cleaning Company',
    dentist: 'Dental Practice',
    'driving-school': 'Driving School',
    garage: 'Garage',
    plumber: 'Plumber',
    salon: 'Hair and Beauty Salon',
    tutor: 'Tutor',
    vet: 'Vet Practice',
  }),
  ...of('health-wellness', {
    nutritionist: 'Nutritionist',
    'personal-trainer': 'Personal Trainer',
    physio: 'Physio',
    therapist: 'Therapist',
    yoga: 'Yoga Studio',
  }),
  ...of('shops-makers', {
    bookshop: 'Bookshop',
    boutique: 'Clothing Boutique',
    ceramics: 'Potter',
    florist: 'Florist',
    jeweller: 'Jeweller',
  }),
  ...of('creative', {
    architect: 'Architecture Studio',
    author: 'Author',
    band: 'Band',
    designer: 'Designer',
    'film-maker': 'Film-Maker',
    illustrator: 'Illustrator',
    photographer: 'Photographer',
    podcast: 'Podcast',
  }),
  ...of('business', {
    accountant: 'Firm of Accountants',
    agency: 'Digital Agency',
    app: 'Phone App',
    coach: 'Coach',
    consultancy: 'Consultancy',
    'law-firm': 'Law Firm',
    'product-launch': 'Product Launch',
    saas: 'Software Product',
  }),
  ...of('events', {
    event: 'Conference',
    festival: 'Music Festival',
    meetup: 'Meetup',
    party: 'Birthday Party',
    wedding: 'Wedding',
    'wedding-venue': 'Wedding Venue',
  }),
  ...of('community', {
    charity: 'Charity',
    church: 'Church',
    club: 'Club',
    nursery: 'Nursery',
    'parish-council': 'Parish Council',
    pta: 'School PTA',
    'sports-club': 'Sports Club',
  }),
  ...of('property-travel', {
    'estate-agent': 'Estate Agent',
    'holiday-let': 'Holiday Cottage',
    hotel: 'Hotel',
    'tour-guide': 'Tour Guide',
  }),
  ...of('personal', {
    cv: 'CV',
    journal: 'Blog',
    links: 'Link in Bio',
    memorial: 'Memorial',
    personal: 'Personal Site',
  }),
]);

/** The kind of site a template makes, or null for a blank one and for a template since gone. */
export const siteKindOf = (template: string | undefined): SiteKindOf | null =>
  (template !== undefined && KINDS.get(template)) || null;

/** "a Bakery", "an Estate Agent". */
export const withArticle = (name: string): string =>
  `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;

export const siteKindIds = (): string[] => [...KINDS.keys()];
