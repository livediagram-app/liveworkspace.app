# Site templates

Start a Site's **From a Template** (`SITE_TEMPLATES`, `buildSiteFromTemplate`, `@livesites/templates/site`): whole,
multi-page websites, each with its own theme, header, footer and pages of library sections in its own words, so a
person picks the one nearest their business, changes the names and the pictures and publishes, rather than building
from nothing. How one is built (fresh ids, links by page key) is in
[Section Library](./section-library.md#site-templates); this spec is who they are for, what each holds and the bar
each meets.

## The decision

Thomas, 2026-12-29: "We need way better templates and categories for different use cases please so people can jump
in and edit something to make it theirs without having to build from scratch most times. Think about who might use the
app to build a website and cater for as many as you can. Each template should be incredibly high quality".

So the six templates (a bakery, a software product, an architect, a conference, a journal and a personal site) grow
to sixty-four, in ten categories named for who the site is for, and Start a Site's list is filtered by category and
searched by name and use.

Thomas, 2026-12-29: "The fieldwork template is awful, giant text and poor layouts, improve it and review other
templates for quality, and add new ones to fill key gaps". So every template's type is sized to its words (Themes,
"Sized to its words"), each is reviewed at Desktop and Phone, light and dark, and nine more fill the gaps a survey of
who builds a site found: a hair and beauty salon, a builder, a car garage, a nursery, a parish council, a coach, a
podcast, a clothing boutique and a wedding venue, sixty-four in all.

## Who builds a website with livesites

People who need a good site this week and have no designer: they know their trade, not layout.

- **Owners of a local business** that people visit or call: a restaurant, a pub, a plumber, a builder, a garage, a
  salon, a vet. They need the menu or the services with prices, the hours, where they are and a way to book or call.
- **Practitioners who sell their time**: a therapist, a physio, a tutor, a personal trainer, a coach, a solicitor, an
  accountant. They need trust first (qualifications, who they help, what it costs) and a calm way to get in touch.
- **Makers and small shops** without a checkout: a potter, a florist, a bookshop, a clothing boutique. They need the products shown
  well with Order or Ask buttons (commerce itself is not built).
- **Creative people** winning work or an audience: photographers, designers, illustrators, bands, writers,
  film-makers, podcasters and studios. They need the work large and the words few.
- **Firms and start-ups**: a consultancy, an agency, a software product, an app, a product launch. They need a clear
  offer, proof, pricing and a next step.
- **Organisers** of a wedding, a conference, a meetup, a festival or a party, and the venues that host them: dates,
  the place, the programme, what it costs and replies.
- **Volunteers and local bodies** running a charity, a club, a church, a PTA, a sports team, a nursery or a parish
  council: what they do, when they meet, how to join, give, enrol or have a say.
- **Hosts** of a holiday let, a hotel or a tour, and estate agents: the place shown well, what it costs, how to book
  or view.
- **Individuals**: a CV, a homepage, a blog, a link-in-bio page, a memorial for someone loved.

## Categories

In the category rail's order after **All** (`SITE_TEMPLATE_CATEGORIES`), each with its id
(`siteTemplateCategoryId`: lower case, `&` dropped, words joined by hyphens) and the templates in its order:

| Category          | Id                | Templates                                                                              |
| ----------------- | ----------------- | -------------------------------------------------------------------------------------- |
| Food & Drink      | `food-drink`      | bakery, restaurant, pub, cocktail-bar, food-truck, catering                            |
| Local Services    | `local-services`  | plumber, builder, garage, cleaning, salon, barber, dentist, vet, tutor, driving-school |
| Health & Wellness | `health-wellness` | therapist, physio, nutritionist, yoga, personal-trainer                                |
| Shops & Makers    | `shops-makers`    | ceramics, florist, bookshop, jeweller, boutique                                        |
| Creative          | `creative`        | architect, photographer, designer, illustrator, band, author, film-maker, podcast      |
| Business          | `business`        | saas, consultancy, agency, coach, law-firm, accountant, app, product-launch            |
| Events            | `events`          | event, wedding, wedding-venue, meetup, festival, party                                 |
| Community         | `community`       | charity, club, church, pta, sports-club, nursery, parish-council                       |
| Property & Travel | `property-travel` | holiday-let, hotel, estate-agent, tour-guide                                           |
| Personal          | `personal`        | personal, journal, cv, links, memorial                                                 |

A template is in one category. `SITE_TEMPLATES` lists each category's templates together, in this order, so the
gallery, the agents' catalogue and the marketing site share one order.

## The templates

Each is a fictional but believable business or person, in a real British place, with British spelling, and pages that
fit its trade (Home plus two to five more). Its words are what that business would really say: prices, hours,
names, the questions customers ask. Its look is its own (Themes, below).

| Id               | Site                         | For                                             | Pages after Home                                 | Look                                |
| ---------------- | ---------------------------- | ----------------------------------------------- | ------------------------------------------------ | ----------------------------------- |
| bakery           | Harbour & Hearth             | A bakery and cafe, Whitstable                   | Menu, Visit, Journal, Order                      | Warm Craft preset                   |
| restaurant       | Fennel & Fire                | A seasonal restaurant, Bristol                  | Menus, Private Dining, Our Story, Book           | Candlelit dark, serif, ember accent |
| pub              | The Plough at Ashwell        | A village pub with a kitchen, Hertfordshire     | Food, Drinks, What's On, Find Us                 | Heritage green and brass            |
| cocktail-bar     | Low Tide                     | A basement cocktail bar, Manchester             | Drinks, Book a Booth, Private Hire               | Night, neon on ink                  |
| food-truck       | Big Bao Energy               | A bao food truck, Leeds                         | Menu, Where We Are, Book the Truck               | Loud, playful, round                |
| catering         | Long Table Kitchen           | Event and wedding caterers, Cotswolds           | Menus, Weddings, Corporate, Enquire              | Linen and sage, refined             |
| plumber          | Kettle & Sons                | Plumbing and heating, Leeds                     | Services, Prices, Reviews, Book a Visit          | Trustworthy blue, bold sans         |
| builder          | Ashdown Build                | A builder for extensions and renovations, Derby | Services, Projects, How We Work, Get a Quote     | Site yellow on slate, sturdy sans   |
| garage           | Tŷ Coch Motors               | An independent garage and MOT centre, Swansea   | Servicing & Repairs, MOT, Prices, Book           | Workshop red and steel              |
| cleaning         | Spruce Home Cleaning         | Domestic cleaners, Brighton                     | Services, Prices, How It Works, Get a Quote      | Fresh mint, soft                    |
| salon            | Ivy Row Hair & Beauty        | A hair and beauty salon, Cheltenham             | Services, Prices, Our Team, Book                 | Blush and charcoal, editorial serif |
| barber           | Sharp & Low                  | A barbershop, Glasgow                           | Services, Barbers, Book                          | Black, cream and oxblood, condensed |
| dentist          | Riverside Dental             | A family dental practice, Exeter                | Treatments, Fees, Our Team, New Patients         | Clinical teal, calm                 |
| vet              | Hollybank Vets               | A small-animal practice, Sheffield              | Services, Pet Health Plan, Our Team, Emergencies | Friendly green and warm             |
| tutor            | Clear Maths Tutoring         | A maths and science tutor, Reading              | Subjects, How It Works, Prices, Book a Lesson    | Notebook, ink blue                  |
| driving-school   | Green Light Driving School   | A driving school, Nottingham                    | Lessons, Prices, Instructors, Book               | Signal green, bold                  |
| therapist        | Dr Maya Okafor               | A counselling psychologist, York                | How I Work, Fees, About, Get in Touch            | Soft clay, gentle serif             |
| physio           | Motion Physio                | A physiotherapy clinic, Cardiff                 | Treatments, Conditions, Prices, Book             | Energetic blue, clinical            |
| nutritionist     | Root & Rise Nutrition        | A registered nutritionist, Bath                 | Programmes, About, Recipes, Book a Call          | Olive and citrus                    |
| yoga             | Stillwater Yoga              | A yoga studio, Edinburgh                        | Classes, Timetable, Prices, Teachers             | Calm stone and dusk                 |
| personal-trainer | Forge Fitness                | A personal trainer and small gym, Bristol       | Training, Results, Prices, Start Now             | Black and volt, condensed           |
| ceramics         | Kiln & Clay                  | A potter's studio and shop, Cornwall            | Shop, Commissions, Workshops, About              | Earth and glaze                     |
| florist          | Wild Stems                   | A florist, Norwich                              | Flowers, Weddings, Subscriptions, Order          | Petal pink and green                |
| bookshop         | The Margin                   | An independent bookshop, Hay-on-Wye             | Books, Events, Book Club, Visit                  | Bookish, Caslon and red             |
| jeweller         | Ana Lis Jewellery            | A goldsmith, Birmingham Jewellery Quarter       | Collections, Bespoke, Care, Contact              | Gallery black and gold              |
| boutique         | Wren & Willow                | An independent clothing boutique, Ludlow        | New In, Lookbook, Visit, About                   | Fashion monochrome, blush           |
| architect        | Quarry & Lane                | An architecture studio                          | Projects, Studio, Contact                        | Gallery preset                      |
| photographer     | Imogen Hale Photography      | A wedding and portrait photographer, Bath       | Portfolio, Weddings, Pricing, Contact            | Gallery white, thin serif           |
| designer         | Theo Park                    | A brand and product designer, London            | Work, About, Contact                             | Swiss grid, one bold accent         |
| illustrator      | Pip Marlowe                  | An illustrator, Margate                         | Portfolio, Shop, Clients, Commissions            | Colourful and hand-made             |
| band             | The Lantern Society          | A folk-rock band, Belfast                       | Music, Tour, About, Contact                      | Night, poster type                  |
| author           | Ruth Adeyemi                 | A novelist                                      | Books, About, Events, Newsletter                 | Literary, Garamond                  |
| film-maker       | Northlight Films             | A factual film-maker, Newcastle                 | Films, Services, About, Contact                  | Cinema dark                         |
| podcast          | Small Hours                  | A weekly interview podcast                      | Episodes, About, Listen, Sponsor                 | Late-night radio, signal amber      |
| saas             | Shiftwell                    | A software product                              | Features, Pricing, Customers, Company            | Clean SaaS preset                   |
| consultancy      | Meridian Advisory            | A strategy consultancy, London                  | Services, Approach, Insights, Contact            | Navy and brass, editorial           |
| agency           | Fieldwork                    | A digital agency, Manchester                    | Work, Services, About, Contact                   | Studio, bright                      |
| coach            | Hana Brooks Coaching         | A career and leadership coach, Brighton         | Coaching, For Teams, About, Book a Call          | Warm sand and ink                   |
| law-firm         | Hartley Rowe Solicitors      | A high-street law firm, Chester                 | Services, Fees, Our People, Contact              | Burgundy, classic serif             |
| accountant       | Ledger & Co                  | Accountants for small businesses, Leicester     | Services, Pricing, About, Contact                | Green ledger, tidy                  |
| app              | Pocket Garden                | A plant-care phone app                          | Features, Pricing, Help                          | Bright leaf, round                  |
| product-launch   | Halo Lamp                    | A hardware product's launch                     | Design, Specs, Pre-order                         | Dark, glowing                       |
| event            | Offcut 2027                  | A design conference                             | Programme, Speakers, Venue, Tickets              | Brutal preset                       |
| wedding          | Rosa & Daniel                | A wedding, Lake District                        | Our Day, Travel & Stay, RSVP, Gifts              | Romantic serif, sage                |
| wedding-venue    | Thornbury Barn               | A barn wedding venue, Suffolk                   | Weddings, The Spaces, Packages, Visit            | Oak and cream, refined serif        |
| meetup           | Leeds JS                     | A monthly developer meetup                      | Events, Speak, Sponsors                          | Terminal-bright                     |
| festival         | Fieldsong Festival           | A three-day music festival, Somerset            | Line-up, Tickets, Info, Get Involved             | Festival sunset, display type       |
| party            | Ollie's Big 40th             | A birthday party with replies                   | The Plan, Getting There, RSVP                    | Party pop                           |
| charity          | Open Door Trust              | A homelessness charity, Bristol                 | What We Do, Get Help, Donate, Volunteer          | Warm orange, honest                 |
| club             | Peak Ramblers                | A walking club, Peak District                   | Walks, Join, About                               | Outdoors, map green                 |
| church           | St Aidan's Church            | A parish church, Durham                         | Sundays, Groups, Weddings & Christenings, Visit  | Stone and deep blue                 |
| pta              | Friends of Elmwood Primary   | A primary school PTA                            | Events, Volunteer, Fundraising                   | Crayon bright                       |
| sports-club      | Harrowgate Rovers FC         | A grassroots football club                      | Teams, Fixtures, Join, Sponsors                  | Club colours, condensed             |
| nursery          | Little Acorns Nursery        | A day nursery and pre-school, Milton Keynes     | Our Rooms, A Day Here, Fees & Funding, Visit     | Soft primaries, round               |
| parish-council   | Little Haddon Parish Council | A village parish council, Oxfordshire           | Meetings, Councillors, Report a Problem, News    | Civic green, plain and clear        |
| holiday-let      | The Old Boathouse            | A holiday cottage, Northumberland coast         | The House, Rates, Local Guide, Book              | Coastal driftwood                   |
| hotel            | The Linden                   | A boutique hotel and B&B, Harrogate             | Rooms, Breakfast, Offers, Book                   | Linden green, luxe serif            |
| estate-agent     | Ashby & Wren                 | An independent estate agent, Oxford             | Buy, Sell, Let, Valuation                        | Crisp navy, modern                  |
| tour-guide       | Old Town Walks               | Walking tours, Edinburgh                        | Tours, Private Tours, Reviews, Book              | Heritage, map                       |
| personal         | Rowan Hale                   | A personal site and CV                          | Work, CV, Contact                                | Night preset                        |
| journal          | Weather Permitting           | A writer's journal                              | Essays, About, Subscribe                         | Broadsheet preset                   |
| cv               | Sam Whitfield                | A one-person CV for a job search                | Experience, Projects, Contact                    | Plain, precise                      |
| links            | Juno Reyes                   | A link-in-bio page for a creator                | Shop, Collabs                                    | Bold gradient-free pop              |
| memorial         | Margaret Ellis, 1938 to 2026 | A memorial for a loved one                      | Her Life, Funeral, Memories                      | Quiet, gentle serif                 |

## Themes

- **Their own:** the six earlier templates wear presets; every other one wears a whole theme of its own
  (`templateTheme`, `themeType`: its faces, weight and scale, a light palette, its own dark pair, a shape and a
  motion) with a one- or two-word name (`look`, the name the marketing page gives it). It names no preset, so Theme
  Studio rings none as in use.
- **A page transition to suit it** ([Theme Studio](theme-studio.md) "Page Transitions"): a template wearing a preset
  takes the preset's; every other one takes its own from one table (`TEMPLATE_TRANSITIONS`,
  `sites/template-transitions.ts`, which `sites.test.ts` holds to every template): Fade (often slow) for the calm,
  editorial and serif looks (a law firm, a wedding, a therapist, a bookshop), Rise for the friendly and round (a
  nursery, a vet, a florist), Slide or Push for the bold sans and the energetic (an agency, a festival, a garage),
  Fade Through for the dark and moody (a restaurant, a cocktail bar, a podcast), Zoom for the luxurious (a jeweller,
  a hotel, a boutique) and a quick Wipe for the loud and square (a band, a barber, a gym).
- **No two alike:** no two templates share a palette (background and accent) or a pairing of faces with one accent.
- **Readable:** both palettes pass the contrast check (Theme Studio's), its faces are ones Theme Studio offers, the
  body a text face, and the scale and body size are within the studio's ranges, so the person can keep editing it.
- **Sized to its words** (Thomas, 2026-12-29: "giant text and poor layouts"): a template's scale is chosen for its
  headlines and its trade, never the steepest the studio allows. At Desktop its Display is at most 96 px (6rem), its
  Heading 1 at most 72 and its Heading 2 (a section's heading) at most 52; where Home's headline runs past 50
  characters, Display is at most 86. In practice a scale of 1.25 to 1.33 for a firm, a clinic or a trade whose
  headlines are sentences, and up to 1.41 for a short, expressive headline (a band, a gym, a gallery).

## Sections

Chosen and ordered the way a designer would for that trade, never one layout twice running on a page:

- **Home** opens with a hero and says in its first screen what the business is, where, and the one thing to do next.
  It then shows the offer, proof (reviews, numbers, logos), and ends on a call to action.
- **Each page** has at least three sections, a title and a description of its own for search engines, and opens with a
  hero or the section that is the page (a price list, an about).
- **The real things a visitor wants** are laid out as content, never left to a paragraph: a menu's dishes and prices
  (`pricing.menu`, `pricing.simple`), a timetable, fees, opening hours (`contact.details`), FAQs, a form.
- **Pictures** are the built-in images, each with alt text written for that business; galleries describe every
  picture. Links between pages go by page key, and every button goes somewhere: a page, an email, a phone number or a
  map.
- **Layouts** come from the Section Library's own variants. A template uses a layout over a picture (Over a picture)
  or a Connected section only once those are in the library for everyone.

## Words

- Specific, warm and in the voice of the person who runs it: names, prices, places, hours, the questions customers
  really ask. No lorem ipsum, nothing generic, no em dashes, and British spelling ("colour", "centre", "organise").
- Contact details are fictional but well formed: `01632 960 xxx` phone numbers (Ofcom's drama range), `.co.uk`
  emails, real towns with made-up street numbers.
- **Eyebrows only where they add something** (Thomas, 2026-12-29): the small line over a heading says what the
  heading does not, a date, an event's time and place, a category among several on a page ("Probate", "Hair"), the
  trade and town in a home hero ("Barbers · Argyle Street, Finnieston"), or a label for a heading-less logo row.
  Never a restatement of the heading ("Questions" over "What people ask") or a page's name over its own hero
  ("Pricing" on the Pricing page); most sections have none.
- Each template carries a one-line `blurb` (the card's hover and the agents' catalogue), a short `label` ("Village
  pub"), and `keywords` people search for it by ("pub", "gastropub", "sunday roast").

## Quality bar

Every template is held to it by `sites/sites.test.ts` and `site-build/src/templates.test.ts`:

- It builds with the real build and publishes with no problem at all, every page under the 60 KB budget.
- Its routes pass, Home first, two to five pages after it, every link to a page it has.
- Its theme passes the contrast check in light and dark; no two templates look alike; its headings keep to the
  sizes in Themes ("Sized to its words").
- A dark-first theme (a background of luminance under 0.2) uses none of the bands painted in the text colour
  (`hero.statement`, `header.bar`, `footer.big`), which on its page turn into a near-white slab.
- No two templates in one category open Home with the same hero variant and picture, since the picker shows them side
  by side.
- Every section fills what its kind's sample has, so no sample words leak in; every picture of a section or a gallery
  has alt text; no placeholder text, em dashes or American spellings.
- One h1 a page, only library variants, known icons and art.

And by eye: each is looked at in Start a Site's preview and made at Desktop and Phone, light and dark, its pages read
for spacing, hierarchy, contrast and variety.

## In Start a Site

Start a Site lists the templates in the shared start panel ([Site editor](../004-interface-design/site-editor.md)
"Start a Site"): Recommended (the first of each category), Start Fresh, then a group for each category in the rail, each
template's card its own home page, live; a search finds a template by its name, label, category or keywords
("bakery", "wedding").

## For agents

`change_site`'s `start` takes any template's id, and `list_templates` lists them all with their categories by id
([Site for agents](../024-agents/site-for-agents.md), `siteTemplateCatalogue`). An unknown id is refused with the
closest ones, found by id, name, label, category and keywords.
