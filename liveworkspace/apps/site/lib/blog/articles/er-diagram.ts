import type { BlogArticle } from '../types';

// Checked against main: the Database Schema template (its tables, keys and crow's-foot ends), entities and their
// Cardinality menu (docs in palette/entities), and the Mermaid erDiagram import. SQL is not imported, and is said not
// to be. The design advice is ordinary relational practice.

const TEMPLATE = 'https://www.livediagram.app/new?template=er-diagram';
const ENTITIES = 'https://www.livediagram.app/help/palette/entities/';
const IMPORT = '/help/tabs/import-tabs/';
const COMMENTS = '/help/collaboration/comments/';
const MCP = '/help/account-and-data/connect-ai-mcp/';

export const erDiagram: BlogArticle = {
  slug: 'er-diagram',
  title: 'How to Draw a Database Schema (ER Diagram)',
  searchTerm: 'er diagram',
  description:
    'Draw an ER diagram step by step: find the tables, add keys, join them and get one-to-many right. Crow’s-foot notation explained, with a free template.',
  lede: 'An hour with boxes and lines now, or a migration with real data in it later.',
  summary: 'Find the tables, add the keys, and get the lines between them right.',
  apps: ['livediagram'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'er-diagram.webp',
    alt: 'An ER diagram of a food delivery database: customers, restaurants, orders, couriers and menu items, joined by crow’s-foot lines from key to key.',
    tint: 'livediagram',
  },
  answer:
    'List the things you need to remember, such as customers and orders: each becomes a table. Give every table an id as its primary key. Then ask of each pair “can one of these have many of those?” and put a foreign key on the many side. Where both sides can have many, add a table in between. Draw it as boxes of columns, joined key to key.',
  sections: [
    {
      id: 'find-the-tables',
      title: 'Find the Tables in a Sentence',
      blocks: [
        {
          kind: 'p',
          text: 'Start with plain words, not columns. Write one sentence about what your system does: “A customer places an order with a restaurant, a courier delivers it, and the order contains items from the menu.”',
        },
        {
          kind: 'p',
          text: 'The nouns are your tables: customers, orders, restaurants, couriers, menu items. The verbs are your lines: places, delivers, contains. That one sentence gives you most of a schema, and anyone in the company can tell you whether it is true.',
        },
        {
          kind: 'p',
          text: 'Not every noun earns a table. If it is only ever one fact about something else, it is a column. A customer’s name is a column. A customer’s addresses are a table, as soon as someone wants dinner sent to work.',
        },
      ],
    },
    {
      id: 'read-the-lines',
      title: 'How to Read the Lines',
      blocks: [
        {
          kind: 'p',
          text: 'Crow’s-foot notation looks fussier than it is. Each end of a line says how many. A single bar is one. The three-pronged foot is many. A circle means there might be none at all.',
        },
        {
          kind: 'table',
          head: ['Relationship', 'In plain words', 'Where the key goes'],
          rows: [
            [
              'One to many',
              'A customer places many orders; each order has one customer',
              'customer_id on orders',
            ],
            [
              'One to zero or many',
              'A new restaurant may have no orders yet',
              'restaurant_id on orders',
            ],
            [
              'Many to many',
              'An order has many menu items; a menu item is in many orders',
              'A table in between: order_items',
            ],
            [
              'One to one',
              'Each courier has one licence record',
              'On either, though it is often one table really',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'If you remember one rule, make it this: the foreign key goes on the many side. An order can hold one customer_id. A customer can’t hold a list of order ids without making a mess.',
        },
      ],
    },
    { id: 'template', title: 'Open a Worked Schema', blocks: [{ kind: 'try' }] },
    {
      id: 'draw-it',
      title: 'Draw Your Own in Five Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Add an entity for each table',
              body: `An entity is a title over a list of fields. It arrives with an id and a name, so rename it and carry on ([Entities](${ENTITIES})).`,
            },
            {
              title: 'Type the columns',
              body: 'Double-click a field, type its name, press Tab for the type and Enter for the next. Add only the columns someone will ask about. You are drawing a map, not writing the migration.',
            },
            {
              title: 'Mark the keys',
              body: 'Press the small key beside a field to set PK for a primary key, FK for a foreign key or UK for unique. A table in the middle of a many-to-many often has both on one field.',
            },
            {
              title: 'Join them, field to field',
              body: 'Drag from the dot beside customer_id on orders to id on customers. The line stays on those two fields when you move the boxes, and the crow’s feet are worked out from the keys.',
            },
            {
              title: 'Check each line both ways',
              body: 'Read it aloud from each end. If one direction sounds wrong, select the line and change it under Cardinality.',
            },
          ],
        },
        {
          kind: 'p',
          text: `Already have it as Mermaid? Paste an erDiagram into Import and skip straight to arranging it ([Import](${IMPORT})).`,
        },
      ],
    },
    {
      id: 'mistakes',
      title: 'Five Mistakes Worth Catching on Paper',
      blocks: [
        {
          kind: 'list',
          items: [
            'Looking up old prices. Orders need the price on the day, so copy it to the order line. The example keeps unit_price_pence on order_items for exactly this reason.',
            'Money as a decimal guess. Store pence as whole numbers and say so in the name.',
            'Columns called item1, item2 and item3. That is a table trying to get out.',
            'A status anyone can type into. Write the allowed values in a note beside the table.',
            'No thought for the busiest question. If you will list a restaurant’s open orders all day, note the index you will need next to it.',
          ],
        },
        {
          kind: 'p',
          text: `Then show it to someone who will write queries against it, and ask them to answer three real questions using only the diagram. Where they get stuck, comment on the exact table ([Comments](${COMMENTS})). It is the cheapest review you will ever run.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'What is the difference between an ER diagram and a database schema?',
      answer:
        'An ER diagram is the picture: things and how they relate. The schema is the real definition in your database, with every type and constraint. Teams often use the words for each other, and for most conversations that is fine.',
    },
    {
      question: 'Can I import my SQL and get a diagram?',
      answer: `Not directly. livediagram reads Mermaid’s ER diagrams, and several tools and AI assistants can turn a schema into that. You can also connect an assistant that can see your code and ask it to draw the tables for you ([Connect an AI tool](${MCP})).`,
    },
    {
      question: 'How many tables should one diagram have?',
      answer:
        'Up to about fifteen before people stop reading. Past that, split it by area, such as ordering and payments, and repeat the one or two tables they share.',
    },
    {
      question: 'Should table names be singular or plural?',
      answer:
        'Either, as long as every table does the same. The example uses plurals, because “select from orders” reads well. Nobody has ever lost data over this.',
    },
  ],
  try: {
    title: 'Open the Database Schema',
    body: 'A food delivery schema with six tables, keys and labelled relationships. Change it to your own.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livediagram',
    name: 'Database Schema',
    hint: 'No sign-up needed to start.',
  },
  related: ['terraform-diagram', 'mermaid-diagram-editor', 'claude-architecture-diagram'],
};
