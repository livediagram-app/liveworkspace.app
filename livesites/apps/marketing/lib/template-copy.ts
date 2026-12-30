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
  restaurant: 'Restaurant Website',
  pub: 'Pub Website',
  'cocktail-bar': 'Cocktail Bar Website',
  'food-truck': 'Food Truck Website',
  catering: 'Catering Website',
  ceramics: 'Pottery Website',
  florist: 'Florist Website',
  bookshop: 'Bookshop Website',
  jeweller: 'Jeweller Website',
  plumber: 'Plumber Website',
  cleaning: 'Cleaning Company Website',
  barber: 'Barber Website',
  dentist: 'Dentist Website',
  vet: 'Vet Website',
  tutor: 'Tutor Website',
  'driving-school': 'Driving School Website',
  therapist: 'Therapist Website',
  physio: 'Physiotherapy Website',
  nutritionist: 'Nutritionist Website',
  yoga: 'Yoga Studio Website',
  'personal-trainer': 'Personal Trainer Website',
  'holiday-let': 'Holiday Cottage Website',
  hotel: 'Boutique Hotel Website',
  'estate-agent': 'Estate Agent Website',
  'tour-guide': 'Walking Tour Website',
  photographer: 'Photographer Website',
  designer: 'Designer Portfolio Website',
  illustrator: 'Illustrator Website',
  band: 'Band Website',
  author: 'Author Website',
  'film-maker': 'Film-maker Website',
  cv: 'Online CV Website',
  links: 'Link in Bio Website',
  memorial: 'Memorial Website',
  consultancy: 'Consultancy Website',
  agency: 'Digital Agency Website',
  'law-firm': 'Solicitor Website',
  accountant: 'Accountant Website',
  app: 'App Website',
  'product-launch': 'Product Launch Website',
  wedding: 'Wedding Website',
  meetup: 'Meetup Website',
  festival: 'Festival Website',
  party: 'Party Website',
  charity: 'Charity Website',
  club: 'Club Website',
  church: 'Church Website',
  pta: 'PTA Website',
  'sports-club': 'Sports Club Website',
  salon: 'Hair and Beauty Salon Website',
  builder: 'Builder Website',
  garage: 'Garage and MOT Website',
  nursery: 'Nursery Website',
  'parish-council': 'Parish Council Website',
  coach: 'Coaching Website',
  podcast: 'Podcast Website',
  boutique: 'Clothing Boutique Website',
  'wedding-venue': 'Wedding Venue Website',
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
  restaurant: {
    useFor:
      'Shows set and à la carte Menus with prices and allergens, sells parties on Private Dining, tells the kitchen’s Our Story and takes table requests on a Book page with opening hours.',
    usedBy:
      'Chef-owners, bistros, neighbourhood restaurants and tasting-menu kitchens that want bookings without a third-party app.',
  },
  pub: {
    useFor:
      'Lists the Food and Sunday roasts, the ales on the pumps on Drinks, quiz and music nights on What’s On, and parking, the garden and table bookings on Find Us.',
    usedBy: 'Landlords and landladies of village locals, gastropubs and free houses.',
  },
  'cocktail-bar': {
    useFor:
      'Sets out the signature and classic Drinks list with prices, sells booths with minimum spends on Book a Booth, and wins parties and launches on Private Hire.',
    usedBy: 'Cocktail bars, speakeasies, wine bars and late-night venues that run on reservations.',
  },
  'food-truck': {
    useFor:
      'Puts the Menu and prices up front, tells the queue Where We Are each day of the week, and books weddings and parties through Book the Truck with per-head packages.',
    usedBy: 'Street food traders, market stalls, coffee vans and pizza trucks.',
  },
  catering: {
    useFor:
      'Shares sample Menus priced per head, walks couples through Weddings, sells office lunches on Corporate and gathers dates, guests and budgets on Enquire.',
    usedBy: 'Wedding caterers, private chefs, event caterers and corporate lunch businesses.',
  },
  ceramics: {
    useFor:
      'Puts a potter’s handmade pieces on show with prices in a Shop, takes table sets through Commissions, fills wheel classes from a Workshops page and tells the maker’s story on About.',
    usedBy:
      'Potters, ceramicists and small studio makers who sell from their own shelves, at markets and to restaurants.',
  },
  florist: {
    useFor:
      'Shows bouquets by size and price on Flowers, wins wedding work with packages on Weddings, sells weekly deliveries through Subscriptions and takes delivery orders on an Order page.',
    usedBy: 'High-street florists, flower farmers and wedding florists who deliver locally.',
  },
  bookshop: {
    useFor:
      'Shares staff picks and priced new and second-hand titles on Books, sells seats for readings on Events, runs a monthly Book Club and helps visitors find the shop on Visit.',
    usedBy:
      'Independent booksellers, second-hand and antiquarian dealers, and community bookshops.',
  },
  jeweller: {
    useFor:
      'Presents priced collections, walks couples through a Bespoke engagement ring, lists repair prices on Care and books studio appointments from Contact.',
    usedBy: 'Goldsmiths, independent jewellers and bench jewellers who make to order and repair.',
  },
  plumber: {
    useFor:
      'Shows your services and areas covered, puts fixed call-out, servicing and boiler prices on a Prices page, collects Reviews, and turns calls into jobs with a Book a Visit form.',
    usedBy:
      'Plumbers, Gas Safe heating engineers, boiler installers, bathroom fitters and other trades whose customers ring when something breaks.',
  },
  cleaning: {
    useFor:
      'Lays out regular and one-off cleans on Services, hourly and end-of-tenancy rates on Prices, the first visit and key handling on How It Works, and ends with a Get a Quote form.',
    usedBy:
      'Domestic cleaning companies, independent cleaners, end-of-tenancy specialists and holiday let changeover teams.',
  },
  barber: {
    useFor:
      'Puts the price list for cuts, beards and shaves up front, introduces each barber and their days, and takes chair requests on a Book page with hours and directions.',
    usedBy:
      'Barbershops, independent barbers renting a chair, and men’s grooming studios that take bookings and walk-ins.',
  },
  dentist: {
    useFor:
      'Explains Treatments in plain words, publishes care plans and private Fees, lists Our Team with their GDC numbers, and registers New Patients through a form.',
    usedBy:
      'Family dental practices, private and mixed NHS clinics, orthodontists and cosmetic dentists looking for new patients.',
  },
  vet: {
    useFor:
      'Covers Services and everyday fees, sells a monthly Pet Health Plan, introduces the vets and nurses, and gives owners a clear Emergencies page with the 24-hour number.',
    usedBy:
      'Independent small-animal vets, pet clinics, and practices with their own health plan and out-of-hours partner.',
  },
  tutor: {
    useFor:
      'Sets out Subjects and exam boards, how a lesson runs on How It Works, hourly and block Prices, and fills the diary with a Book a Lesson form for a free trial.',
    usedBy:
      'Private tutors in maths, science, languages or music, retired and part-time teachers, and small tutoring businesses.',
  },
  'driving-school': {
    useFor:
      'Describes manual, automatic and intensive Lessons, shows block Prices and extras, introduces the Instructors and areas covered, and celebrates recent passes before the Book form.',
    usedBy:
      'Driving schools, independent ADIs, automatic-only instructors and intensive course providers.',
  },
  therapist: {
    useFor:
      'Explains how you work and what a first session feels like, sets out your fees plainly on a Fees page, introduces you on About, and gives nervous clients a gentle Get in Touch form.',
    usedBy:
      'Counsellors, psychotherapists, psychologists and coaches in private practice who need to come across as warm and trustworthy before anyone picks up the phone.',
  },
  physio: {
    useFor:
      'Lists your Treatments and the Conditions you see with typical recovery times, publishes a clear Prices page with insurance details, and takes appointment requests on Book.',
    usedBy:
      'Physiotherapy, sports injury and rehab clinics, osteopaths and chiropractors who want patients to book without ringing round first.',
  },
  nutritionist: {
    useFor:
      'Sells your Programmes with prices and what each includes, tells your story on About, shares seasonal Recipes that bring people back, and books discovery calls from Book a Call.',
    usedBy:
      'Registered nutritionists, dietitians and health coaches who work one-to-one, in clinic or online.',
  },
  yoga: {
    useFor:
      'Describes each of your Classes, lays out the weekly Timetable day by day, prices passes and memberships on Prices, and introduces the Teachers who lead them.',
    usedBy:
      'Yoga, pilates and meditation studios, and independent teachers running regular classes and beginners’ courses.',
  },
  'personal-trainer': {
    useFor:
      'Shows the ways people can train with you, proves it with client Results and numbers, sets out monthly Prices without contracts, and turns visitors into free consultations on Start Now.',
    usedBy: 'Personal trainers, strength coaches, small private gyms and online fitness coaches.',
  },
  'holiday-let': {
    useFor:
      'Walks guests round The House room by room, gives seasonal Rates, extras and house rules, shares your Local Guide of walks and pubs, and collects date enquiries on Book so guests book direct.',
    usedBy:
      'Owners of holiday cottages, lodges, flats and self-catering lets who want bookings without platform fees.',
  },
  hotel: {
    useFor:
      'Presents your Rooms with nightly rates by season, makes a feature of Breakfast, promotes packages and vouchers on Offers, and takes direct booking requests on Book.',
    usedBy: 'Boutique hotels, B&Bs, guest houses, inns and restaurants with rooms.',
  },
  'estate-agent': {
    useFor:
      'Lists homes for sale with prices on Buy, explains your fees and marketing on Sell, covers landlords and tenants on Let, and wins instructions through a free Valuation form.',
    usedBy:
      'Independent estate agents, letting and property management agencies, and new homes sales teams.',
  },
  'tour-guide': {
    useFor:
      'Sets out your daily Tours with times, prices and routes, sells Private Tours to families and groups, shows off guest Reviews, and takes bookings on Book.',
    usedBy:
      'Walking tour companies, Blue Badge and freelance guides, ghost walks and food or history tour operators.',
  },
  photographer: {
    useFor:
      'Shows your weddings and portraits large on a Portfolio page, walks couples through the day on Weddings, lists every collection on Pricing and checks their date on Contact.',
    usedBy:
      'Wedding, portrait, family and brand photographers who want enquiries from couples who already like their style.',
  },
  designer: {
    useFor:
      'Leads with three case studies, keeps an archive on Work, sets out services and fixed fees on About, and takes a short brief on Contact.',
    usedBy:
      'Freelance brand, graphic, UX and product designers, and small two- or three-person studios.',
  },
  illustrator: {
    useFor:
      'Fills a Portfolio with books, editorial and murals, sells prints and cards on Shop, proves it with Clients and prices the work on Commissions.',
    usedBy:
      'Illustrators, printmakers and artists who take commissions and sell a few things of their own.',
  },
  band: {
    useFor:
      'Puts the new record and the next shows on Home, the tracklist and discography on Music, every date with tickets on Tour, the members on About and booking contacts on Contact.',
    usedBy:
      'Bands, solo musicians, singer-songwriters and DJs who tour and release their own records.',
  },
  author: {
    useFor:
      'Presents each book with buy links on Books, tells your story on About, lists readings and takes invitations on Events, and grows a mailing list on Newsletter.',
    usedBy: 'Novelists, poets, non-fiction writers and debut authors with a book to promote.',
  },
  'film-maker': {
    useFor:
      'Shows your films full width on Films, prices commissioned work on Services, introduces the crew on About and takes project briefs on Contact.',
    usedBy:
      'Factual film-makers, videographers and small production companies who make their own films as well as commissions.',
  },
  cv: {
    useFor:
      'Turns your CV into a site: a summary and references on Home, roles, skills and education on Experience, results on Projects, and your notice period on Contact.',
    usedBy:
      'Job seekers, graduates and people changing careers who want a CV recruiters can scan in a minute.',
  },
  links: {
    useFor:
      'Makes every link a big card on Home, sells your products on Shop and gives brands your audience numbers and rates on Collabs.',
    usedBy:
      'Creators, influencers, podcasters and small online sellers who need one link for every profile.',
  },
  memorial: {
    useFor:
      'Gathers a life story on Her Life, the service, reception and donations on Funeral, and words from family and friends on Memories, with a form to add one.',
    usedBy:
      'Families and friends arranging a funeral, a celebration of life or a lasting online tribute.',
  },
  consultancy: {
    useFor:
      'Puts a partner-led practice in front of boards: Services with typical fees, an Approach page with the partners, Insights essays and a Contact form that books a first meeting.',
    usedBy:
      'Strategy and management consultants, interim executives, board advisers and small advisory partnerships.',
  },
  agency: {
    useFor:
      'Lets the work sell the studio: Work case studies with results, Services with published project prices, an About page with the team and a Contact page that takes a brief and a budget.',
    usedBy:
      'Digital, design, branding and web agencies, product studios and freelance collectives.',
  },
  'law-firm': {
    useFor:
      'Gives a high-street practice its Services, a Fees page that publishes conveyancing, wills and probate prices the way the SRA expects, Our People with direct lines, and a Contact page with a quote form and a complaints procedure.',
    usedBy:
      'High-street solicitors, conveyancers, will writers, probate practitioners and small family or employment law firms.',
  },
  accountant: {
    useFor:
      'Shows small businesses exactly what they will pay: Services from year-end accounts to payroll, Pricing with fixed monthly packages and one-off fees, an About page with qualifications, and a Contact page that books a free call.',
    usedBy: 'Chartered and certified accountants, bookkeepers, tax advisers and payroll bureaux.',
  },
  app: {
    useFor:
      'Turns visitors into downloads with App Store and Google Play buttons, a Features tour, Pricing for free and paid plans, and a Help centre with answers and a support form.',
    usedBy:
      'Indie app makers, start-ups launching a mobile app, and teams that need a landing page for an iPhone or Android product.',
  },
  'product-launch': {
    useFor:
      'Builds anticipation for a physical product with the Design story behind it, full Specs and what is in the box, and a Pre-order page with launch prices, a delivery date and a reservation form.',
    usedBy:
      'Hardware start-ups, product designers, makers running a first batch, and crowdfunding campaigns moving to their own site.',
  },
  wedding: {
    useFor:
      'Tells guests everything about the big day: Our Day has the running order and dinner, Travel & Stay has trains and places to sleep, RSVP collects replies with dietary needs and a song, and Gifts sets out what you would like, if anything.',
    usedBy:
      'Couples planning a wedding, civil partnership or vow renewal who want one link to send everyone instead of a hundred texts.',
  },
  meetup: {
    useFor:
      'Keeps a regular meetup running: Events lists the next talks and the running order, Speak is an always-open call for speakers with a pitch form, and Sponsors shows the packages and who backs you.',
    usedBy:
      'Organisers of developer meetups, user groups and evening talk series run by volunteers.',
  },
  festival: {
    useFor:
      'Sells a festival and answers every question before it is asked: the Line-up by day and stage, ticket tiers and extras, an Info page on travel, camping, access and packing, and Get Involved for crew and traders.',
    usedBy: 'Promoters of small music, arts and family festivals, and the volunteers who run them.',
  },
  party: {
    useFor:
      'Turns an invitation into a page: The Plan has the night hour by hour with food and drink, Getting There covers taxis, last trains and beds, and RSVP gathers replies, allergies and song requests.',
    usedBy:
      'Anyone throwing a milestone birthday, anniversary, leaving do or reunion who would rather not chase replies in a group chat.',
  },
  charity: {
    useFor:
      'Shows what the charity does and asks for support honestly: What We Do with where the money goes, Get Help for people who need it today, Donate with real costs and Gift Aid, and Volunteer with roles and an application.',
    usedBy:
      'Small and local charities, trusts and community interest companies that need donors, volunteers and the people they serve to find them.',
  },
  club: {
    useFor:
      'Brings in new members and keeps current ones informed: Walks has the programme with grades and meeting points, Join sets out free tasters, fees and a form, and About introduces the committee and the club’s story.',
    usedBy:
      'Volunteer-run clubs and societies, from walking and running groups to choirs, camera clubs and book circles.',
  },
  church: {
    useFor:
      'Welcomes newcomers and serves the parish: Sundays explains each service and what to expect, Groups lists the week’s activities, Weddings & Christenings covers fees and booking, and Visit covers access and opening hours.',
    usedBy:
      'Parish churches, chapels and faith communities whose clergy, wardens and parish office keep the site up to date.',
  },
  pta: {
    useFor:
      'Makes helping the school easy: Events lists the year’s fairs and discos with prices, Volunteer offers one-hour jobs and explains safeguarding, and Fundraising shows exactly where last year’s money went.',
    usedBy: 'PTAs, PTFAs and Friends of school associations at primary and secondary schools.',
  },
  'sports-club': {
    useFor:
      'Runs a club’s front door: Teams with training times and coaches, Fixtures with match day info, Join with subs, tasters and the welfare officer, and Sponsors with shirt and board packages.',
    usedBy:
      'Grassroots football, rugby, cricket and netball clubs run by volunteer coaches and parents.',
  },
  salon: {
    useFor:
      'Puts a salon’s whole menu online: cuts, colour and treatments on Services, every price by stylist level on Prices, the stylists and therapists on Our Team, and booking, patch tests and cancellation terms on Book.',
    usedBy:
      'Hair salons, beauty salons, nail bars and brow and lash studios that take bookings and want their prices in plain sight.',
  },
  builder: {
    useFor:
      'Wins the next job from the last one: extensions, lofts and renovations on Services, finished projects with their budgets on Projects, how a build runs from survey to sign-off on How We Work, and a quote request on Get a Quote.',
    usedBy:
      'Builders, renovation firms, loft and extension specialists and small construction companies who quote for homeowners.',
  },
  garage: {
    useFor:
      'Answers what drivers ring to ask: servicing and repairs, the MOT and what it covers, fixed prices for the common jobs, opening hours, and a booking form with a courtesy car option.',
    usedBy: 'Independent garages, MOT centres, tyre and exhaust centres and mobile mechanics.',
  },
  nursery: {
    useFor:
      'Shows parents what a day is like: the rooms by age on Our Rooms, the day hour by hour on A Day Here, day rates and funded hours on Fees & Funding, and a show-round booking on Visit.',
    usedBy:
      'Day nurseries, pre-schools, childminders and holiday clubs who want parents to feel at home before they visit.',
  },
  'parish-council': {
    useFor:
      'Keeps a village informed in plain English: meeting dates, agendas and minutes on Meetings, who the councillors are on Councillors, a way to report potholes and streetlights on Report a Problem, and notices on News.',
    usedBy:
      'Parish, town and community councils, residents’ associations and village halls run by volunteers and a clerk.',
  },
  coach: {
    useFor:
      'Explains how coaching works and what it costs: one-to-one packages on Coaching, team programmes on For Teams, credentials and approach on About, and a free first call on Book a Call.',
    usedBy: 'Career, leadership, executive and life coaches, mentors and independent trainers.',
  },
  podcast: {
    useFor:
      'Gives a show its home: every episode with its guest and running time on Episodes, the hosts on About, every app it is on under Listen, and audience numbers and rates for advertisers on Sponsor.',
    usedBy:
      'Interview, comedy, business and community podcasts, and radio shows that live on as podcasts.',
  },
  boutique: {
    useFor:
      'Brings people through the door: this week’s arrivals with prices on New In, the season’s looks on Lookbook, hours, alterations and styling appointments on Visit, and the story and brands stocked on About.',
    usedBy:
      'Independent clothing boutiques, vintage shops, menswear stores and gift shops without an online checkout.',
  },
  'wedding-venue': {
    useFor:
      'Sells the day and the place: ceremonies and receptions on Weddings, every room with its capacity on The Spaces, packages and seasonal prices on Packages, and open days and viewings on Visit.',
    usedBy:
      'Barn, country house, hotel and farm wedding venues, and event spaces that host celebrations.',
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
