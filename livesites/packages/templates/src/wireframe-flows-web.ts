// The site templates' pages, in a browser (docs/specs/007-editor/wireframe-pages.md "Templates"): each site's pages
// in its own words and linked. Pure data, gathered in wireframe-flow-data.ts.
import type { WireframeFlow, WireframeFlowKind } from './wireframe-flow-kit';

export const WEB_FLOWS: Partial<Record<WireframeFlowKind, WireframeFlow>> = {
  // A marketing site: the landing page, pricing and the way in.
  'wireframe-website': {
    device: 'browser',
    brand: 'Northstar',
    links: { Northstar: 'Home', Pricing: 'Pricing', 'Log In': 'Sign In', 'Get Started': 'Sign In' },
    screens: [
      { name: 'Home', layout: 'wf-landing-page', links: { 'Start Free': 'Sign In' } },
      {
        name: 'Pricing',
        layout: 'wf-pricing',
        links: { Choose: 'Sign In', 'Start Trial': 'Sign In' },
      },
      {
        name: 'Sign In',
        layout: 'wf-sign-in',
        copy: { 'Welcome Back': 'Back to Your Team' },
        links: { 'Sign In': 'Home' },
      },
    ],
  },
  // An online store in the browser, from the shop to paying.
  'wireframe-online-store': {
    device: 'browser',
    brand: 'Loomhouse',
    links: { Shop: 'Shop', Loomhouse: 'Shop' },
    screens: [
      {
        name: 'Shop',
        layout: 'wf-shop-grid',
        copy: { '$24.00': '$48.00', '$30.00': '$32.00' },
        links: { 'Linen Shirt': 'Product', 'Canvas Tote': 'Product' },
      },
      {
        name: 'Product',
        layout: 'wf-product-detail',
        copy: {
          'Product Name': 'Linen Shirt',
          '$49.00': '$48.00',
          'Home  /  Shop  /  Product': 'Home  /  Shirts  /  Linen Shirt',
        },
        links: { 'Add to Cart': 'Cart' },
      },
      { name: 'Cart', layout: 'wf-cart', links: { Checkout: 'Checkout' } },
      {
        name: 'Checkout',
        layout: 'wf-checkout',
        copy: {
          '$49.00': '$116.00',
          '$5.00': 'Free',
          '$54.00': '$116.00',
          'Pay $54.00': 'Pay $116.00',
        },
        links: { 'Pay $116.00': 'Shop' },
      },
    ],
  },
  // A blog: the posts, one to read, and a way to get in touch.
  'wireframe-blog': {
    device: 'browser',
    brand: 'Field Notes',
    copy: {
      Product: 'Latest',
      Pricing: 'Topics',
      Customers: 'About',
      Docs: 'RSS',
      'Log In': 'Sign In',
      'Get Started': 'Subscribe',
    },
    links: { 'Field Notes': 'Blog', Latest: 'Blog', About: 'Contact' },
    screens: [
      {
        name: 'Blog',
        layout: 'wf-blog',
        links: { 'How Small Teams Ship Faster': 'Article', 'The Five Minute Standup': 'Article' },
      },
      { name: 'Article', layout: 'wf-article', copy: { Stories: 'Latest' } },
      {
        name: 'Contact',
        layout: 'wf-contact',
        copy: {
          'Let’s Talk': 'Write to Field Notes',
          'Questions, feedback or a demo: we usually reply within a day.':
            'Story ideas, corrections or a guest post: I read every note.',
          'hello@example.com': 'jordan@fieldnotes.example',
          '+44 20 7946 0000': '+44 113 496 0712',
          '12 High Street, London': 'Writing from Leeds',
          'How can we help?': 'What should I write about next?',
          'Send Message': 'Send Note',
        },
      },
    ],
  },
  // A company's site: home, the people, help and contact.
  'wireframe-company-site': {
    device: 'browser',
    brand: 'Tidewater',
    copy: { Pricing: 'Contact', Customers: 'Team', Docs: 'Help', 'Get Started': 'Try It Free' },
    links: { Tidewater: 'Home', Team: 'Team', Help: 'Help', Contact: 'Contact' },
    screens: [
      {
        name: 'Home',
        layout: 'wf-landing-page',
        copy: {
          'New: Team Spaces': 'New: Contractor Payments',
          'Work Together, Wherever You Are': 'Payroll Done Before Lunch',
          'One calm place for your team’s plans, notes and files.':
            'Pay your whole team in three clicks, the taxes worked out for you.',
          'Start Free': 'Start a Trial',
          'Fast to Start': 'Runs Itself',
          'Set up in minutes, no training needed.': 'Set the dates once and every payday follows.',
          'Built for Teams': 'Every Country',
          'Invite everyone and work together live.':
            'Pay people in 40 countries, in their own money.',
          'Private by Default': 'Checked Every Year',
          'Your data stays yours, always.': 'Encrypted, audited and backed up nightly.',
        },
        links: { 'Book a Demo': 'Contact', 'Start a Trial': 'Contact' },
      },
      {
        name: 'Team',
        layout: 'wf-team',
        copy: {
          'Twelve people building calm tools for busy teams.':
            'Twelve people making payday the easy day.',
        },
      },
      {
        name: 'Help',
        layout: 'wf-help-center',
        copy: {
          Docs: 'Team',
          Community: 'Contact',
          Status: 'Home',
          'Search for answers': 'Search payroll help',
          'How do I reset my password?': 'How do I add a new starter?',
          'Can I change my plan later?': 'Can I pay contractors abroad?',
          'Where do I find my invoices?': 'When does the money leave?',
          'How do I invite my team?': 'How are the taxes worked out?',
          'Is my data backed up?': 'Where are my payslips?',
        },
      },
      {
        name: 'Contact',
        layout: 'wf-contact',
        copy: {
          'Let’s Talk': 'Switch to Tidewater',
          'Questions, feedback or a demo: we usually reply within a day.':
            'Moving your payroll over? We set it up with you in a week.',
          'hello@example.com': 'sales@tidewater.example',
          '+44 20 7946 0000': '+44 117 496 0388',
          '12 High Street, London': '4 Quay Street, Bristol',
          'How can we help?': 'How many people do you pay?',
          'Send Message': 'Book a Call',
        },
      },
    ],
  },
  // A product's launch in the browser: the landing page and pricing, then signing up through to the first screen.
  'wireframe-launch-site': {
    device: 'browser',
    brand: 'Brightside',
    copy: {
      Product: 'How It Works',
      Customers: 'Installers',
      Docs: 'FAQ',
      'Get Started': 'Get a Quote',
    },
    links: {
      Brightside: 'Home',
      Pricing: 'Pricing',
      'Get a Quote': 'Sign Up',
      'Log In': 'Sign Up',
    },
    screens: [
      {
        name: 'Home',
        layout: 'wf-landing-page',
        copy: {
          'New: Team Spaces': 'New: Home Batteries',
          'Work Together, Wherever You Are': 'Sunshine, Paid Monthly',
          'One calm place for your team’s plans, notes and files.':
            'Solar panels on your roof for one flat fee, fitted in a day.',
          'Start Free': 'Check My Roof',
          'Book a Demo': 'See the Savings',
          'Fast to Start': 'Fitted in a Day',
          'Set up in minutes, no training needed.':
            'A survey from space, a date, one day up there.',
          'Built for Teams': 'Nothing Upfront',
          'Invite everyone and work together live.': 'No deposit: pay monthly from the first bill.',
          'Private by Default': 'Cared For 25 Years',
          'Your data stays yours, always.': 'Repairs and a yearly clean, always included.',
        },
        links: { 'Check My Roof': 'Sign Up', 'See the Savings': 'Pricing' },
      },
      {
        name: 'Pricing',
        layout: 'wf-pricing',
        copy: {
          'Simple Pricing': 'One Flat Monthly Fee',
          'Start free, upgrade when your team grows.':
            'Panels, fitting and care in one bill, with no deposit.',
          Starter: 'Terrace',
          '$0/mo': '£39/mo',
          '1 project': '6 panels',
          'Basic support': 'A yearly clean',
          Choose: ['Pick Terrace', 'Pick Detached'],
          Team: 'Semi',
          '$12/mo': '£59/mo',
          'Unlimited projects': '10 panels',
          'Shared spaces': 'A home battery',
          'Priority support': 'Two cleans a year',
          'Start Trial': 'Pick Semi',
          Business: 'Detached',
          '$29/mo': '£89/mo',
          'Everything in Team': 'Everything in Semi',
          'Admin controls': '16 panels',
          SSO: 'A car charger',
        },
        links: { 'Pick Terrace': 'Sign Up', 'Pick Semi': 'Sign Up', 'Pick Detached': 'Sign Up' },
      },
      {
        name: 'Sign Up',
        layout: 'wf-sign-up',
        copy: {
          '“We shipped our first release a week after signing up.”':
            '“Our first bill after the fitting was £11. It used to be £94.”',
          'Priya Patel · Lumen': 'Priya Patel · Bristol',
          'Create Your Account': 'Get Your Roof Checked',
          'Free for 14 days, no card needed.': 'Free and from the sky: no visit needed.',
          Password: 'Postcode',
          'At least 8 characters': 'BS1 4QA',
          'Create Account': 'Check My Roof',
        },
        links: { 'icon:zap': 'Home', 'Check My Roof': 'Verify' },
      },
      {
        name: 'Verify',
        layout: 'wf-verify-code',
        copy: {
          'Check Your Email': 'Your Roof Report Is Ready',
          'We sent a 6-digit code to you@example.com': 'Enter the code we emailed you to open it.',
          Verify: 'See My Report',
        },
        links: { 'See My Report': 'Welcome' },
      },
      {
        name: 'Welcome',
        layout: 'wf-empty-state',
        copy: {
          Projects: 'My Roof',
          Team: 'Bills',
          Reports: 'Help',
          'Nothing Here Yet': 'Your Roof Fits 10 Panels',
          'Projects you create will show up here.':
            'About £640 a year back. Pick a plan to lock it in.',
          'Create a Project': 'Pick a Plan',
        },
        links: { 'Pick a Plan': 'Pricing' },
      },
    ],
  },
  // A studio's portfolio: what it does, the work, one project told in full, and a way to start one.
  'wireframe-portfolio': {
    device: 'browser',
    brand: 'Harbour Studio',
    copy: {
      // Each nav word in a slot it fits: the longest, Contact, where Customers was.
      Product: 'Work',
      Pricing: 'Studio',
      Customers: 'Contact',
      Docs: 'News',
      'Log In': 'Instagram',
      'Get Started': 'Start a Project',
      Library: 'Work',
      Albums: ['Studio', 'Packaging'],
      Shared: 'Contact',
      Stories: 'Work',
      Topics: 'Studio',
      About: 'Hello',
    },
    links: {
      'Harbour Studio': 'Home',
      Work: 'Work',
      Contact: 'Contact',
      Hello: 'Contact',
      'Start a Project': 'Contact',
    },
    screens: [
      {
        name: 'Home',
        layout: 'wf-landing-page',
        copy: {
          'New: Team Spaces': 'Now Booking: Spring 2027',
          'Work Together, Wherever You Are': 'Brands People Remember',
          'One calm place for your team’s plans, notes and files.':
            'A small studio for identities, packaging and websites, from Glasgow.',
          'Start Free': 'See the Work',
          'Book a Demo': 'Start a Project',
          'Fast to Start': 'Identity',
          'Set up in minutes, no training needed.': 'Names, marks and the rules that keep them.',
          'Built for Teams': 'Packaging',
          'Invite everyone and work together live.':
            'Boxes, labels and bags that sell on the shelf.',
          'Private by Default': 'Websites',
          'Your data stays yours, always.': 'Sites that say it all in one scroll.',
        },
        links: { 'See the Work': 'Work' },
      },
      {
        name: 'Work',
        layout: 'wf-gallery',
        copy: {
          'October 2026': 'Selected Work',
          Favourites: 'Identity',
          Videos: 'Websites',
        },
        links: { Identity: 'Case Study' },
      },
      {
        name: 'Case Study',
        layout: 'wf-article',
        copy: {
          Design: 'Identity',
          'How Small Teams Ship Faster Without Burning Out': 'Renaming a Ninety Year Old Bakery',
          'Jordan Lee': 'Harbour Studio',
          '6 min read · 19 Oct 2026': 'Identity and packaging · 2026',
          'More Stories': 'More Work',
          'Writing Briefs People Read': 'A Coffee Roaster’s First Shop',
          'The Five Minute Standup': 'Signs for a City Library',
          'Design Reviews That Work': 'A Ferry Company Goes Online',
          '4 min read': 'Case study',
        },
        links: { 'More Work': 'Work' },
      },
      {
        name: 'Contact',
        layout: 'wf-contact',
        copy: {
          'Let’s Talk': 'Start a Project',
          'Questions, feedback or a demo: we usually reply within a day.':
            'Tell us what you are making. We reply within two working days.',
          'hello@example.com': 'studio@harbour.example',
          '+44 20 7946 0000': '+44 141 496 0275',
          '12 High Street, London': '3 Clyde Place, Glasgow',
          'How can we help?': 'What are you making?',
          'Send Message': 'Send Brief',
        },
        links: { 'Send Brief': 'Home' },
      },
    ],
  },
  // A conference's site: the event, who is speaking, the tickets and registering for one.
  'wireframe-event-site': {
    device: 'browser',
    brand: 'Shipshape',
    copy: {
      // Each nav word in a slot it fits: the longest, Programme, where Customers was.
      Product: 'Talks',
      Pricing: 'Tickets',
      Customers: 'Programme',
      Docs: 'Venue',
      'Log In': 'Sponsor',
      'Get Started': 'Get Tickets',
    },
    links: {
      Shipshape: 'Home',
      Tickets: 'Tickets',
      Talks: 'Speakers',
      'Get Tickets': 'Tickets',
    },
    screens: [
      {
        name: 'Home',
        layout: 'wf-landing-page',
        copy: {
          'New: Team Spaces': '12 to 13 May 2027 · Manchester',
          'Work Together, Wherever You Are': 'Two Days on Making Things People Love',
          'One calm place for your team’s plans, notes and files.':
            'Forty talks and workshops from the people building the tools you use.',
          'Start Free': 'Get Tickets',
          'Book a Demo': 'See Speakers',
          'Fast to Start': 'Forty Talks',
          'Set up in minutes, no training needed.': 'Two stages, every talk filmed and shared.',
          'Built for Teams': 'Hands-On Workshops',
          'Invite everyone and work together live.': 'Small rooms, real problems, your laptop.',
          'Private by Default': 'An Evening Social',
          'Your data stays yours, always.': 'Food, music and the speakers on the first night.',
        },
        links: { 'See Speakers': 'Speakers' },
      },
      {
        name: 'Speakers',
        layout: 'wf-team',
        copy: {
          'Meet the Team': 'Speakers',
          'Twelve people building calm tools for busy teams.':
            'Twelve speakers from teams that ship every week.',
        },
      },
      {
        name: 'Tickets',
        layout: 'wf-pricing',
        copy: {
          'Simple Pricing': 'Tickets',
          'Start free, upgrade when your team grows.': 'Early bird prices until 1 March.',
          Starter: 'Online',
          '$0/mo': '£49',
          '1 project': 'Every talk, streamed',
          'Basic support': 'Recordings for a year',
          Choose: ['Buy Online', 'Buy Workshop'],
          Team: 'Conference',
          '$12/mo': '£299',
          'Unlimited projects': 'Both days in person',
          'Shared spaces': 'Lunch and the social',
          'Priority support': 'Recordings for a year',
          'Start Trial': 'Buy Conference',
          Business: 'Workshop',
          '$29/mo': '£449',
          'Everything in Team': 'Everything in Conference',
          'Admin controls': 'A workshop seat',
          SSO: 'The speakers’ dinner',
        },
        links: {
          'Buy Online': 'Register',
          'Buy Conference': 'Register',
          'Buy Workshop': 'Register',
        },
      },
      {
        name: 'Register',
        layout: 'wf-sign-up',
        copy: {
          '“We shipped our first release a week after signing up.”':
            '“The best two days of my year, every year.”',
          'Priya Patel · Lumen': 'Priya Patel · Lumen',
          'Create Your Account': 'Register',
          'Free for 14 days, no card needed.': 'Your ticket arrives by email.',
          Password: 'Company',
          'At least 8 characters': 'Lumen',
          'Create Account': 'Pay and Register',
        },
        links: { 'icon:zap': 'Home', 'Pay and Register': 'Home' },
      },
    ],
  },
};
