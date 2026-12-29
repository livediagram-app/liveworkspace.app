// A parish church in Durham: services, groups, weddings and christenings, and visiting (docs/specs/030-site/site-templates.md).
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const office = { kind: 'email' as const, email: 'office@staidansdurham.org.uk' };
const vicar = { kind: 'email' as const, email: 'vicar@staidansdurham.org.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Gilesgate%20Durham',
};

export const CHURCH_SITE: SiteTemplate = {
  id: 'church',
  name: 'St Aidan’s Church',
  label: 'Church or faith group',
  blurb:
    'A parish church with service times, what a Sunday is like, its groups through the week, weddings and christenings, and visiting.',
  category: 'Community',
  keywords: [
    'church',
    'parish',
    'faith',
    'services',
    'christening',
    'wedding',
    'chapel',
    'worship',
  ],
  theme: templateTheme({
    type: themeType('eb-garamond', 'newsreader', 500, 1.36, {
      headingTracking: -0.01,
      baseSize: 18,
    }),
    palette: {
      background: '#f1efea',
      surface: '#faf9f6',
      text: '#1a2133',
      muted: '#4c5468',
      accent: '#1f3a6e',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#0f1626',
      surface: '#18213a',
      text: '#ece9e2',
      muted: '#b4bccd',
      accent: '#9db7ea',
      'accent-ink': '#0f1626',
    },
    shape: 'square',
    motion: 'calm',
  }),
  look: 'Stone & Lapis',
  description:
    'St Aidan’s is the Church of England parish church for Gilesgate, Durham: Sunday services at 8am, 10am and 6pm, groups for every age, and a welcome for everyone.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'St Aidan’s Church',
      buttons: [{ text: 'Sunday Services', link: pageLink('sundays') }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'St Aidan’s Church, Gilesgate',
      body: 'A Church of England parish in the Diocese of Durham. Everyone is welcome, whoever you are and whatever you believe.',
      note: '© 2027 The Parochial Church Council of St Aidan, Gilesgate · Registered charity no. 1131468',
      items: [
        { title: 'Church', text: 'Sherburn Road, Gilesgate\nDurham DH1 2JR' },
        {
          title: 'Parish office',
          text: 'office@staidansdurham.org.uk\n01632 960 512, Tue to Fri, 9am to 1pm',
        },
        { title: 'Safeguarding', text: 'Parish Safeguarding Officer, Janet Rowe\n07700 900 518' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'St Aidan’s Church, Gilesgate, Durham: Sunday services at 8am, 10am and 6pm, toddler group, choir, lunch club and the food bank. Everyone is welcome.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Parish church of Gilesgate, Durham',
            heading: 'An open door on Sherburn Road since 1868.',
            body: 'We are a friendly, ordinary Church of England parish: a sung Eucharist on Sunday mornings, a quiet service at eight, Evensong at six, and a lot of tea in between. Come as you are.',
            buttons: [
              { text: 'Service Times', link: pageLink('sundays') },
              { text: 'Plan a Visit', link: pageLink('visit') },
            ],
            image: {
              art: 'arches',
              alt: 'The nave of St Aidan’s, its sandstone arches lit by the west window',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'This Sunday',
            heading: 'Service times',
            body: 'Every service is open to anyone. You do not need to know what to do; someone will show you.',
            items: [
              {
                title: 'Holy Communion',
                meta: 'Sunday 8am',
                text: 'Quiet, said, from the Book of Common Prayer. Thirty-five minutes.',
                points: [],
              },
              {
                title: 'Parish Eucharist',
                meta: 'Sunday 10am',
                text: 'Our main service, with the choir, Sunday school and coffee after.',
                points: [],
              },
              {
                title: 'Choral Evensong',
                meta: 'Sunday 6pm',
                text: 'Candlelit, sung, and a lovely way to end the weekend.',
                points: [],
              },
              {
                title: 'Midweek Communion',
                meta: 'Wednesday 10am',
                text: 'In the Lady Chapel, followed by coffee in the hall.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Through the week',
            heading: 'Not just Sundays',
            body: 'The church and hall are busy most days. These are a few of the regulars.',
            items: [
              {
                icon: 'heart',
                title: 'Little Fish toddler group',
                text: 'Mondays 9:30 to 11:30am in the hall. Toys, songs and good coffee. £1 a family.',
              },
              {
                icon: 'utensils',
                title: 'Thursday lunch club',
                text: 'A two-course lunch for £4, for anyone who would like company. Noon in the hall.',
              },
              {
                icon: 'bag',
                title: 'Gilesgate food bank',
                text: 'Fridays 10am to 1pm. No referral needed. Donations in the porch any day.',
              },
            ],
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'From the vicar',
            heading: 'The Revd Canon Helen Ashby',
            body: 'Church is not for people who have it all worked out. It is for people who would like some company while they work it out.',
            buttons: [],
            image: { art: 'portrait', alt: 'Helen Ashby in the church porch' },
          },
        },
        {
          variant: 'gallery.feature',
          content: {
            eyebrow: 'Life at St Aidan’s',
            heading: 'A year in the parish',
            items: [
              {
                image: {
                  art: 'arches',
                  alt: 'The church lit by candles for the Christmas carol service',
                },
                title: 'Carols by candlelight',
              },
              {
                image: { art: 'leaf', alt: 'Harvest produce piled around the font' },
                title: 'Harvest',
              },
              {
                image: { art: 'portrait', alt: 'The choir in red robes in the choir stalls' },
                title: 'The choir',
              },
              {
                image: { art: 'sun', alt: 'Children at the Easter egg hunt in the churchyard' },
                title: 'Easter morning',
              },
              {
                image: { art: 'stack', alt: 'Food bank shelves stacked with tins in the hall' },
                title: 'The food bank',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Thinking of coming along?',
            body: 'The 10am service is the best place to start. Someone will meet you at the door.',
            buttons: [
              { text: 'What to Expect', link: pageLink('sundays') },
              { text: 'Email the Vicar', link: vicar },
            ],
          },
        },
      ],
    },
    {
      key: 'sundays',
      title: 'Sundays',
      route: '/sundays',
      description:
        'Sunday services at St Aidan’s, Gilesgate: what each service is like, what happens for children, receiving communion, and what to expect on your first visit.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Sundays',
            heading: 'Three services, one welcome.',
            body: 'Whether you would like an hour of quiet or a full choir and a crowd of children, there is a Sunday service for you.',
            buttons: [
              { text: 'Plan a Visit', link: pageLink('visit') },
              { text: 'Ask a Question', link: office },
            ],
            image: { art: 'arches', alt: 'Sunlight through the east window onto the altar' },
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'The services',
            heading: 'What each one is like',
            body: 'Large-print service books and a hearing loop at every service.',
            items: [
              {
                title: '8am Holy Communion',
                meta: '35 min',
                text: 'Said, traditional language, no music. About twenty people and a lot of peace.',
              },
              {
                title: '10am Parish Eucharist',
                meta: '1 hr 10 min',
                text: 'Modern language, hymns, the choir, Sunday school for ages 3 to 11, then coffee and cake.',
              },
              {
                title: '6pm Choral Evensong',
                meta: '45 min',
                text: 'Psalms, readings and the choir singing by candlelight. You can simply sit and listen.',
              },
              {
                title: 'Fourth Sunday: All Age',
                meta: '10am, 45 min',
                text: 'Shorter and noisier, for families, with a craft and a song with actions.',
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Your first visit',
            heading: 'What to expect',
            body: 'If anything worries you, email Helen beforehand and she will meet you at the door.',
            items: [
              {
                icon: 'users',
                title: 'A welcomer at the door',
                text: 'They will hand you a service sheet and show you where to sit, if you would like.',
              },
              {
                icon: 'heart',
                title: 'Children welcome everywhere',
                text: 'Noise is fine. There is a soft play corner at the back and a baby change in the hall.',
              },
              {
                icon: 'book',
                title: 'Everything is printed',
                text: 'Every word and every hymn is on the sheet, so you can follow along or just listen.',
              },
              {
                icon: 'coffee',
                title: 'Coffee after',
                text: 'In the hall at the 10am service, with fair trade coffee and someone’s lemon drizzle.',
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'People often ask',
            items: [
              {
                title: 'Can I receive communion?',
                text: 'If you are baptised and receive communion in your own church, you are welcome to. Otherwise, come up for a blessing, with a book or your arms crossed.',
              },
              {
                title: 'What should I wear?',
                text: 'Whatever you like. Some people dress up, most do not.',
              },
              {
                title: 'Do I have to give money?',
                text: 'No. There is a collection plate, but visitors are guests. Many regulars give monthly by bank instead.',
              },
              {
                title: 'Are services online?',
                text: 'The 10am service is streamed live and stays up for a week. Ask the office for the link.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'See you on Sunday.',
            body: 'Parking, access and how to find us are on the Visit page.',
            buttons: [{ text: 'Plan a Visit', link: pageLink('visit') }],
          },
        },
      ],
    },
    {
      key: 'groups',
      title: 'Groups',
      route: '/groups',
      description:
        'Groups at St Aidan’s, Gilesgate: Little Fish toddlers, the choir, youth club, home groups, Thursday lunch club and the food bank, with days and times.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Groups and activities',
            heading: 'Something on most days, for every age.',
            body: 'From toddlers on a Monday to the lunch club on a Thursday, our groups are open to everyone in Gilesgate, church-goer or not.',
            buttons: [
              { text: 'Ask the Office', link: office },
              { text: 'Sunday Services', link: pageLink('sundays') },
            ],
            image: {
              art: 'blob',
              alt: 'Toddlers and parents singing in a circle in the church hall',
            },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'The week',
            heading: 'Groups and when they meet',
            body: 'All in the church hall unless it says otherwise. Term time only where marked.',
            items: [
              {
                title: 'Monday',
                meta: '9:30am',
                text: 'Little Fish toddler group.',
                points: ['Ages 0 to 4 with a grown-up', '£1 a family, term time'],
              },
              {
                title: 'Tuesday',
                meta: '7:30pm',
                text: 'Choir practice, in church.',
                points: ['Adults and young people from 9', 'No audition, just a willingness'],
              },
              {
                title: 'Wednesday',
                meta: '7pm',
                text: 'Home groups and the youth club.',
                points: ['Home groups in members’ homes', 'Youth club, ages 11 to 16, term time'],
              },
              {
                title: 'Thursday',
                meta: 'Noon',
                text: 'Lunch club.',
                points: ['Two courses for £4', 'Lifts available, ring the office'],
              },
              {
                title: 'Friday',
                meta: '10am',
                text: 'Gilesgate food bank.',
                points: ['No referral needed', 'Volunteers always welcome'],
              },
            ],
          },
        },
        {
          variant: 'team.circles',
          content: {
            eyebrow: 'Who’s who',
            heading: 'Clergy and staff',
            body: 'Supported by a team of churchwardens, readers and around eighty volunteers.',
            items: [
              { title: 'The Revd Canon Helen Ashby', meta: 'Vicar', image: { art: 'portrait' } },
              { title: 'The Revd Samuel Ojo', meta: 'Curate', image: { art: 'portrait' } },
              { title: 'Ruth Calvert', meta: 'Director of music', image: { art: 'portrait' } },
              {
                title: 'Gareth Pye',
                meta: 'Youth and families worker',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Could you give an hour a week?',
            body: 'The food bank and the lunch club both need more hands. No need to be a church member.',
            buttons: [{ text: 'Offer to Help', link: office }],
            image: { art: 'stack', alt: 'Volunteers packing food parcels in the hall' },
          },
        },
      ],
    },
    {
      key: 'occasions',
      title: 'Weddings & Christenings',
      route: '/weddings-and-christenings',
      description:
        'Getting married or having a baby christened at St Aidan’s, Gilesgate: who can, what it costs, banns, the church fees and how to book.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Weddings, christenings and funerals',
            heading: 'The big days of your life, in your parish church.',
            body: 'You do not need to be a churchgoer to marry here or bring a child to be christened. If you live in Gilesgate, or have a family connection to St Aidan’s, this is your church.',
            buttons: [
              { text: 'Email the Vicar', link: vicar },
              { text: 'Visit the Church', link: pageLink('visit') },
            ],
            image: {
              art: 'rings',
              alt: 'A bride and groom leaving through the west door under confetti',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Getting married',
            heading: 'From first email to the aisle',
            body: 'Allow at least six months, more for a summer Saturday.',
            items: [
              {
                title: 'Get in touch',
                text: 'Email Helen with a date in mind. She will tell you whether you qualify and if the date is free.',
              },
              {
                title: 'Meet the vicar',
                text: 'A cup of tea and a chat about the service, the music and the two of you.',
              },
              {
                title: 'Banns are read',
                text: 'On three Sundays in the three months before, here and in your home parish.',
              },
              {
                title: 'Rehearse',
                text: 'A run-through in church the week before, usually on the Thursday evening.',
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Fees for 2027',
            heading: 'What it costs',
            body: 'Statutory fees are set nationally by the Church of England each January. Extras are for our organist, choir and bell ringers.',
            items: [
              {
                title: 'Christening',
                meta: 'Free',
                text: 'During the 10am service or on a Sunday afternoon.',
                points: [
                  'Preparation evening for parents',
                  'A candle and certificate',
                  'No fee, ever',
                ],
                button: { text: 'Ask About a Christening', link: vicar },
              },
              {
                title: 'Wedding',
                meta: 'from £580',
                text: 'Statutory fees, banns and certificate.',
                points: ['Organist £140', 'Choir £220', 'Bell ringers £180'],
                button: { text: 'Ask About a Wedding', link: vicar },
              },
              {
                title: 'Funeral',
                meta: 'from £230',
                text: 'In church, with the vicar.',
                points: [
                  'A visit to plan it with you',
                  'Organist £140',
                  'Burial in the churchyard by arrangement',
                ],
                button: { text: 'Talk to the Vicar', link: vicar },
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Questions',
            heading: 'Can we, and how?',
            items: [
              {
                title: 'We do not live in the parish. Can we marry here?',
                text: 'Often, yes, if one of you was baptised here, has lived here for six months, or your parents or grandparents married here. Ask and we will check.',
              },
              {
                title: 'Can a divorced person marry in church?',
                text: 'Yes, in many cases. Helen will talk it through with you in confidence.',
              },
              {
                title: 'How old can a child be for a christening?',
                text: 'Any age. Older children and adults are baptised too, often at Easter.',
              },
              {
                title: 'Can we choose our own music?',
                text: 'Within reason, yes. Ruth, our director of music, loves a challenge.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Enquire',
            heading: 'Tell us about your day',
            body: 'Helen or Samuel will reply within a week.',
            items: [
              { icon: 'mail', title: 'Vicar', text: 'vicar@staidansdurham.org.uk' },
              { icon: 'phone', title: 'Parish office', text: '01632 960 512' },
            ],
            fields: [
              { title: 'Your names', meta: 'text', text: 'Alex Morgan and Sam Reid' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'What it is for', meta: 'select', text: 'Wedding, christening or funeral' },
              {
                title: 'Dates and your link to St Aidan’s',
                meta: 'textarea',
                text: 'When you are thinking of, and where you live',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
      ],
    },
    {
      key: 'visit',
      title: 'Visit',
      route: '/visit',
      description:
        'Visit St Aidan’s Church, Sherburn Road, Gilesgate: opening hours, parking, step-free access and a hearing loop, and what to see inside the Victorian church.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Visit',
            heading: 'Open every day, for a look or a quiet minute.',
            body: 'The church is open from 9am to 4pm daily. Light a candle, sit for a while, or look for the medieval stone in the north aisle.',
            buttons: [
              { text: 'Get Directions', link: map },
              { text: 'Sunday Services', link: pageLink('sundays') },
            ],
            image: {
              art: 'arches',
              alt: 'St Aidan’s sandstone tower above the trees on Sherburn Road',
            },
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Finding us',
            heading: 'At the top of Gilesgate bank',
            body: 'A fifteen-minute walk uphill from Durham Market Place, or the 20 bus to Sherburn Road.',
            items: [
              { icon: 'map', title: 'Address', text: 'Sherburn Road, Gilesgate, Durham DH1 2JR' },
              { icon: 'clock', title: 'Open', text: 'Every day, 9am to 4pm' },
              {
                icon: 'car',
                title: 'Parking',
                text: 'Twelve spaces by the hall, two for blue badges',
              },
            ],
            image: { art: 'leaf', alt: 'The lychgate and churchyard path in spring' },
            fields: [],
            buttons: [{ text: 'Email the Office', link: office }],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Access',
            heading: 'Everyone can get in',
            body: 'Tell us if anything else would help, and we will do our best.',
            items: [
              {
                icon: 'home',
                title: 'Step-free',
                text: 'A ramp at the south door and level floors throughout.',
              },
              {
                icon: 'message',
                title: 'Hearing loop',
                text: 'In church and the hall, switched on for every service.',
              },
              {
                icon: 'book',
                title: 'Large print',
                text: 'Service sheets and hymn books in large print at the door.',
              },
              { icon: 'users', title: 'Accessible toilet', text: 'In the hall, with baby change.' },
            ],
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'Inside',
            heading: 'Things to look for',
            items: [
              {
                image: { art: 'rings', alt: 'The carved stone font with its oak cover' },
                title: 'The font',
                text: 'Carved in 1868 from Durham sandstone, still used most Sundays.',
              },
              {
                image: { art: 'arches', alt: 'Stained glass of St Aidan with a stag' },
                title: 'The Aidan window',
                text: 'St Aidan and the stag, by a Newcastle glazier, 1921.',
              },
              {
                image: { art: 'stack', alt: 'A worn carved stone set into the north wall' },
                title: 'The old stone',
                text: 'A fragment of a medieval cross, found when the vestry was built.',
              },
              {
                image: { art: 'grid', alt: 'Kneelers embroidered with local scenes' },
                title: 'The kneelers',
                text: 'Two hundred of them, stitched by the parish for the millennium.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Visiting with a group or school?',
            body: 'We give free tours by arrangement.',
            buttons: [{ text: 'Email the Office', link: office }],
          },
        },
      ],
    },
  ],
};
