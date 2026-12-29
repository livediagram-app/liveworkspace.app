// A memorial for a loved one (docs/specs/030-site/site-templates.md "Personal").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const family = { kind: 'email' as const, email: 'rememberingmargaret@ellisfamily.co.uk' };
const hospice = { kind: 'url' as const, url: 'tel:01632960733' };
const directors = { kind: 'url' as const, url: 'tel:01632960715' };
const church = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Otley%20Road%20Harrogate',
};

export const MEMORIAL_SITE: SiteTemplate = {
  id: 'memorial',
  name: 'Margaret Ellis, 1938 to 2026',
  label: 'Memorial or tribute',
  blurb:
    'A quiet memorial for someone loved: their life, the funeral and how to give in their name, and memories shared by friends.',
  category: 'Personal',
  keywords: [
    'memorial',
    'funeral',
    'tribute',
    'in memory',
    'obituary',
    'celebration of life',
    'remembrance',
  ],
  theme: templateTheme({
    type: themeType('newsreader', 'source-serif-4', 400, 1.33, {
      headingTracking: -0.01,
      baseSize: 18,
    }),
    palette: {
      background: '#f4f2ee',
      surface: '#fbfaf8',
      text: '#2a2725',
      muted: '#5f5a55',
      accent: '#566a55',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#191a1c',
      surface: '#222326',
      text: '#ecebe7',
      muted: '#b5b2ac',
      accent: '#a9bfa5',
      'accent-ink': '#191a1c',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Sage & Stone',
  description:
    'Remembering Margaret Ellis of Harrogate, 1938 to 2026: midwife, gardener, choir alto and much-loved Nana. Her life, her funeral and memories from those who knew her.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'Margaret Ellis',
      buttons: [{ text: 'Share a Memory', link: pageLink('memories') }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'Margaret Ellis, 1938 to 2026',
      body: 'Made with love by her family. Thank you for remembering her with us.',
      note: '© 2026 The Ellis family',
      items: [
        { title: 'Write to the family', text: 'rememberingmargaret@ellisfamily.co.uk' },
        { title: 'Give in her name', text: 'Nidd Valley Hospice at Home' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Margaret Ellis died peacefully at home in Harrogate on 14 December 2026, aged 88. Funeral details, her life story and memories from family and friends.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: '2 May 1938 to 14 December 2026',
            heading: 'Margaret Ellis',
            body: 'Midwife, gardener, choir alto, and Nana to five. Margaret died peacefully at home in Harrogate, with her family around her and the radio on, aged 88.',
            buttons: [
              { text: 'Funeral Details', link: pageLink('funeral') },
              { text: 'Share a Memory', link: pageLink('memories') },
            ],
            image: {
              art: 'leaf',
              alt: 'Margaret in her garden in a blue cardigan, laughing, holding a trug of sweet peas',
            },
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'From her family',
            heading: 'Thank you for being here.',
            body: 'Mum would have been astonished by how many of you have called, written and knocked on the door with a casserole. She never thought of herself as anyone special. She just turned up, for everyone, for eighty-eight years.\n\nWe have made this page so that the people who loved her can find the funeral details, read a little about her life, and leave a memory for us to keep. Please do.',
            buttons: [{ text: 'Read Her Life', link: pageLink('life') }],
            image: { art: 'portrait', alt: 'Anne and David, Margaret’s children' },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'The funeral',
            heading: 'Thursday 14 January 2027',
            body: 'Everyone who knew Margaret is welcome. Please wear a splash of colour; she could not bear to see people in black.',
            items: [
              {
                icon: 'calendar',
                title: 'Service, 11am',
                text: 'St Columba’s Methodist Church, Otley Road, Harrogate.',
              },
              {
                icon: 'coffee',
                title: 'Afterwards',
                text: 'Tea, sandwiches and her famous parkin at the Swan Rooms, Swan Road.',
              },
              {
                icon: 'heart',
                title: 'Instead of flowers',
                text: 'Donations to the Nidd Valley Hospice at Home, who cared for her so gently.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Memories',
            heading: 'Some of what you have shared',
            items: [
              {
                text: 'She delivered both of my children and, thirty years later, knitted hats for both of theirs.',
                title: 'Carol Hebden',
                meta: 'Friend and neighbour',
              },
              {
                text: 'Margaret sang alto next to me for forty years and never once let me come in early.',
                title: 'Jean Whitaker',
                meta: 'St Columba’s choir',
              },
              {
                text: 'Nana taught me to plant potatoes, play rummy and never leave a party without saying thank you.',
                title: 'Ellie Ellis',
                meta: 'Granddaughter',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Do you have a memory of Margaret?',
            body: 'A story, a photograph or a few words. We are reading every one.',
            buttons: [
              { text: 'Share a Memory', link: pageLink('memories') },
              { text: 'Write to the Family', link: family },
            ],
          },
        },
      ],
    },
    {
      key: 'life',
      title: 'Her Life',
      route: '/her-life',
      description:
        'The life of Margaret Ellis: from a Sheffield childhood to forty years as a Harrogate midwife, sixty years of marriage to Peter, her garden, her choir and her family.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Her life',
            heading: 'Eighty-eight years, most of them spent looking after somebody.',
            body: 'Margaret Ann Ellis, née Barraclough, was born in Sheffield in 1938, the eldest of four. She brought around three thousand babies into the world, grew prize-winning sweet peas, and never missed a Sunday.',
            buttons: [
              { text: 'Share a Memory', link: pageLink('memories') },
              { text: 'Funeral Details', link: pageLink('funeral') },
            ],
            image: {
              art: 'leaf',
              alt: 'Margaret’s allotment in summer, rows of sweet peas on canes',
            },
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'Her story',
            heading: 'A life in chapters',
            items: [
              {
                image: {
                  art: 'arches',
                  alt: 'A black and white photograph of a terraced street in Sheffield',
                },
                title: 'Sheffield, 1938',
                text: 'Born on Abbeydale Road, the eldest of four. She looked after her brothers before she could reach the stove.',
              },
              {
                image: {
                  art: 'portrait',
                  alt: 'A young nurse in uniform and cap outside a hospital',
                },
                title: 'Training, 1956',
                text: 'Moved to Harrogate to train as a nurse, then a midwife. She stayed for forty years.',
              },
              {
                image: { art: 'rings', alt: 'A wedding photograph outside a stone chapel' },
                title: 'Peter, 1961',
                text: 'Married Peter Ellis, a printer she met at a dance. Fifty-eight years together, until he died in 2019.',
              },
              {
                image: { art: 'sun', alt: 'Two small children on a beach at Filey with buckets' },
                title: 'Anne and David',
                text: 'Two children, holidays at Filey every August, and a house always full of other people’s children too.',
              },
              {
                image: { art: 'leaf', alt: 'Margaret with a rosette beside a vase of sweet peas' },
                title: 'The allotment',
                text: 'Plot 14 on Kingsley Road for thirty years. Best sweet peas in the Harrogate show, six times.',
              },
              {
                image: {
                  art: 'blob',
                  alt: 'Margaret surrounded by grandchildren at her eightieth birthday',
                },
                title: 'Nana',
                text: 'Five grandchildren and two great-grandchildren, all of whom she taught to cheat at rummy.',
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'In her words',
            heading: 'Margaret, to every new mother',
            body: 'Put the kettle on, love. Babies come when they are ready, and so does everything else.',
            buttons: [],
            image: { art: 'portrait', alt: 'Margaret in her nurse’s uniform, 1970' },
          },
        },
        {
          variant: 'team.list',
          content: {
            eyebrow: 'Her family',
            heading: 'Those she leaves',
            body: 'The much-loved wife of the late Peter, Margaret is remembered with love by her family.',
            items: [
              {
                title: 'Anne Hartley',
                meta: 'Daughter',
                image: { art: 'portrait', alt: 'Anne Hartley' },
              },
              { title: 'David Ellis', meta: 'Son', image: { art: 'portrait', alt: 'David Ellis' } },
              {
                title: 'Ellie, Tom and Grace',
                meta: 'Grandchildren',
                image: { art: 'portrait', alt: 'Ellie, Tom and Grace' },
              },
              {
                title: 'Josh and Kate',
                meta: 'Grandchildren',
                image: { art: 'portrait', alt: 'Josh and Kate' },
              },
              {
                title: 'Alfie and Rose',
                meta: 'Great-grandchildren',
                image: { art: 'portrait', alt: 'Alfie and Rose' },
              },
              {
                title: 'Brian and Keith',
                meta: 'Her brothers',
                image: { art: 'portrait', alt: 'Brian and Keith' },
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Did you know Margaret?',
            body: 'We would love to add your memories to hers.',
            buttons: [{ text: 'Share a Memory', link: pageLink('memories') }],
          },
        },
      ],
    },
    {
      key: 'funeral',
      title: 'Funeral',
      route: '/funeral',
      description:
        'Funeral details for Margaret Ellis: the service at St Columba’s Methodist Church, Harrogate, on Thursday 14 January 2027 at 11am, the reception after, and donations.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'The funeral',
            heading: 'Thursday 14 January 2027, at eleven o’clock.',
            body: 'A service of thanksgiving at St Columba’s Methodist Church, where Margaret sang for forty years, followed by a private committal for the family. Everyone is welcome.',
            buttons: [
              { text: 'Get Directions', link: church },
              { text: 'Give in Her Name', link: hospice },
            ],
            image: {
              art: 'arches',
              alt: 'The stone arched doorway of St Columba’s church in winter sun',
            },
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'The day',
            heading: 'Where and when',
            body: 'Please arrive by 10.45am. The church seats two hundred, and there will be a screen in the hall next door.',
            items: [
              { icon: 'calendar', title: 'Service', text: 'Thursday 14 January 2027, 11am' },
              {
                icon: 'map',
                title: 'Church',
                text: 'St Columba’s Methodist Church, 86 Otley Road, Harrogate HG2 0DP',
              },
              {
                icon: 'coffee',
                title: 'Afterwards',
                text: 'The Swan Rooms, 3 Swan Road, Harrogate HG1 2SA, from 12.30pm',
              },
            ],
            image: {
              art: 'stripes',
              alt: 'Inside St Columba’s, the choir stalls and a window of plain glass',
            },
            fields: [],
            buttons: [{ text: 'Get Directions', link: church }],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Flowers and donations',
            heading: 'Giving in her name',
            body: 'Margaret spent her last month at home because of the Nidd Valley Hospice at Home nurses. Nothing would have pleased her more.',
            items: [
              {
                icon: 'heart',
                title: 'Donations',
                text: 'To the Nidd Valley Hospice at Home, by phone on 01632 960 733, or in the box at the church door.',
              },
              {
                icon: 'flower',
                title: 'Flowers',
                text: 'Family flowers only, please. If you would like to bring something, a single sweet pea or a sprig from your garden.',
              },
              {
                icon: 'pen',
                title: 'Cards',
                text: 'To the family, care of J. Whitaker & Sons, 22 Station Parade, Harrogate HG1 1TT.',
              },
            ],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Questions',
            heading: 'If you are coming',
            items: [
              {
                title: 'What should I wear?',
                text: 'Whatever you like, with a little colour. Margaret loved blue.',
              },
              {
                title: 'Can I bring children?',
                text: 'Yes, please do. She spent her life with children, and there is a quiet room by the hall.',
              },
              {
                title: 'Where can I park?',
                text: 'The church car park is small. There is free parking on Victoria Avenue, a five-minute walk.',
              },
              {
                title: 'I cannot be there. Can I watch?',
                text: 'The service will be streamed. Email the family and we will send you the link.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Arrangements by J. Whitaker & Sons',
            body: 'For anything about the day, please call the funeral directors, who know our wishes.',
            buttons: [
              { text: 'Call 01632 960 715', link: directors },
              { text: 'Email the Family', link: family },
            ],
          },
        },
      ],
    },
    {
      key: 'memories',
      title: 'Memories',
      route: '/memories',
      description:
        'Memories of Margaret Ellis shared by her family, friends, colleagues and the families she helped as a midwife, with a form to share your own.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Memories',
            heading: 'What she meant to you.',
            body: 'Stories from family, friends, the choir, the allotment and the many families Margaret helped bring into the world. Please add yours.',
            buttons: [
              { text: 'Share a Memory', link: family },
              { text: 'Her Life', link: pageLink('life') },
            ],
            image: { art: 'leaf', alt: 'A jam jar of sweet peas on a sunny windowsill' },
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'From family and friends',
            heading: 'Remembering Margaret',
            items: [
              {
                text: 'Mum could get a nervous dad to sit down, a crying baby to sleep and a stubborn husband to see a doctor, all before lunch. We will miss her every day.',
                title: 'Anne Hartley',
                meta: 'Daughter',
              },
              {
                text: 'In 1979 she delivered me in a snowstorm when the ambulance could not get up the hill. My mother named me after her.',
                title: 'Margaret Dobson',
                meta: 'One of her babies',
              },
              {
                text: 'She gave me half her seed potatoes the year I took the plot next to hers, and told me exactly what I was doing wrong for twenty years.',
                title: 'Harry Moorhouse',
                meta: 'Kingsley Road allotments',
              },
              {
                text: 'The first person to bring a meal when my husband died, and the last to leave the washing up.',
                title: 'Pat Sowerby',
                meta: 'Neighbour for 45 years',
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'From colleagues',
            heading: 'At the hospital',
            items: [
              {
                text: 'Margaret trained half the midwives in North Yorkshire. Calm, kind, and absolutely terrifying if you forgot to wash your hands.',
                title: 'Sister Linda Coates',
                meta: 'Maternity unit, 1975 to 1998',
                image: { art: 'portrait' },
              },
              {
                text: 'She knew every mother’s name and every baby’s weight, and she sent cards on their first birthdays.',
                title: 'Dr Imran Siddiqui',
                meta: 'Obstetrician, retired',
                image: { art: 'portrait' },
              },
              {
                text: 'I was a frightened student on my first night shift. She made me a cup of tea and said, you will be grand. I was.',
                title: 'Joanne Pickles',
                meta: 'Midwife',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Share a memory',
            heading: 'Tell us about Margaret',
            body: 'A line or a page. The family reads each memory before it is added here, and will keep every one.',
            items: [
              { icon: 'mail', title: 'Or write to', text: 'rememberingmargaret@ellisfamily.co.uk' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Your name' },
              { title: 'How you knew her', meta: 'text', text: 'Friend, neighbour, colleague' },
              { title: 'Email', meta: 'email', text: 'So we can thank you' },
              {
                title: 'Your memory',
                meta: 'textarea',
                text: 'A story, a moment, something she said',
              },
            ],
            buttons: [{ text: 'Share My Memory' }],
            note: 'Photographs are very welcome by email.',
          },
        },
      ],
    },
  ],
};
