// The worked example cards of the list templates added with the board layouts (Work Tracker 2015;
// docs/specs/026-plan/plan-templates.md "Example cards", "Reminders", "Shopping List", "Bucket List"). Pure data, read
// into PLAN_TEMPLATE_SEEDS (plan-template-seed-data.ts), whose rules every card here follows: a status of one of its
// template's boards, a type that board takes, days from today, the example team.

import type { SeedCard } from './plan-template-seed-data';
import type { PlanTemplateKind } from './plan-template-catalogue';

type ListKind = 'reminders' | 'shopping-list' | 'bucket-list';

// Repeats land back in To Do (docs/specs/026-plan/plan-templates.md "Starter rules": Move to Today When Due brings
// each to Today on its day). Their weekdays count from today, so the card's own due day is one of them.
const BACK_TO_DO = 'rm-todo';

export const LIST_SEEDS: Readonly<Record<ListKind & PlanTemplateKind, readonly SeedCard[]>> = {
  // Maya's week at home and at work, and the family's bits she keeps track of.
  reminders: [
    {
      type: 'rm-reminder',
      status: 'rm-today',
      title: 'Call the dentist to move Thursday’s check-up',
      assignee: 'maya',
      priority: 'high',
      custom: { 'f-list': 'Health' },
      due: 0,
    },
    {
      type: 'rm-reminder',
      status: 'rm-today',
      title: 'Pay the electricity bill',
      description: 'Reference on the last letter, in the drawer by the door.',
      assignee: 'maya',
      priority: 'medium',
      labels: ['bills'],
      custom: { 'f-list': 'Home' },
      due: 0,
    },
    {
      type: 'rm-reminder',
      status: 'rm-today',
      title: 'Water the plants',
      assignee: 'maya',
      custom: { 'f-list': 'Home' },
      due: 0,
      repeat: { every: 'week', daysFromToday: [0, 3], status: BACK_TO_DO },
    },
    {
      type: 'rm-reminder',
      status: 'rm-todo',
      title: 'Send Priya the slides from Tuesday',
      assignee: 'maya',
      priority: 'medium',
      custom: { 'f-list': 'Work' },
      due: 1,
    },
    {
      type: 'rm-reminder',
      status: 'rm-todo',
      title: 'Take the bins out',
      assignee: 'sam',
      custom: { 'f-list': 'Home' },
      due: 2,
      repeat: { every: 'week', daysFromToday: [2], status: BACK_TO_DO },
    },
    {
      type: 'rm-reminder',
      status: 'rm-todo',
      title: 'Book the kids’ swimming lessons',
      assignee: 'sam',
      custom: { 'f-list': 'Family' },
      due: 3,
    },
    {
      type: 'rm-reminder',
      status: 'rm-todo',
      title: 'Renew the car insurance',
      assignee: 'maya',
      priority: 'high',
      custom: { 'f-list': 'Home' },
      due: 6,
      checklist: [
        ['Get two quotes', true],
        ['Check the no-claims letter', false],
        ['Pay', false],
      ],
    },
    {
      type: 'rm-reminder',
      status: 'rm-todo',
      title: 'Mum’s birthday card',
      assignee: 'maya',
      custom: { 'f-list': 'Family' },
      due: 9,
      checklist: [
        ['Buy the card', false],
        ['Post it', false],
      ],
    },
    {
      type: 'rm-reminder',
      status: 'rm-done',
      title: 'Return the library books',
      assignee: 'sam',
      custom: { 'f-list': 'Errands' },
      due: -1,
    },
    {
      type: 'rm-reminder',
      status: 'rm-done',
      title: 'Pick up the dry cleaning',
      assignee: 'maya',
      custom: { 'f-list': 'Errands' },
      due: -2,
    },
  ],

  // Sam and Maya's weekly shop, split between them, with a lasagne for Saturday.
  'shopping-list': [
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Bananas',
      assignee: 'sam',
      custom: { 'f-aisle': 'Fruit and Veg', 'f-quantity': '6', 'f-shop': 'Supermarket' },
    },
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Spinach',
      assignee: 'sam',
      custom: { 'f-aisle': 'Fruit and Veg', 'f-quantity': '1 bag', 'f-shop': 'Market' },
    },
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Sourdough loaf',
      assignee: 'maya',
      custom: { 'f-aisle': 'Bakery', 'f-quantity': '1', 'f-shop': 'Market' },
    },
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Oat milk',
      assignee: 'sam',
      custom: { 'f-aisle': 'Dairy and Eggs', 'f-quantity': '2 cartons', 'f-shop': 'Supermarket' },
    },
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Free-range eggs',
      assignee: 'sam',
      custom: { 'f-aisle': 'Dairy and Eggs', 'f-quantity': '12', 'f-shop': 'Supermarket' },
    },
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Salmon fillets',
      assignee: 'maya',
      custom: { 'f-aisle': 'Meat and Fish', 'f-quantity': '4', 'f-shop': 'Supermarket' },
    },
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Lasagne for Saturday',
      description: 'Feeds six. Grandma’s recipe, on the fridge.',
      assignee: 'maya',
      labels: ['recipe'],
      custom: { 'f-aisle': 'Cupboard', 'f-shop': 'Supermarket' },
      checklist: [
        ['Lasagne sheets', true],
        ['Passata', false],
        ['Mozzarella', false],
        ['Fresh basil', true],
      ],
    },
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Chickpeas',
      assignee: 'sam',
      custom: { 'f-aisle': 'Cupboard', 'f-quantity': '2 tins', 'f-shop': 'Supermarket' },
    },
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Washing-up liquid',
      assignee: 'sam',
      custom: { 'f-aisle': 'Household', 'f-quantity': '1', 'f-shop': 'Supermarket' },
    },
    {
      type: 'sh-item',
      status: 'sh-to-buy',
      title: 'Hay fever tablets',
      assignee: 'maya',
      custom: { 'f-aisle': 'Household', 'f-quantity': '1 box', 'f-shop': 'Pharmacy' },
    },
    {
      type: 'sh-item',
      status: 'sh-basket',
      title: 'Apples',
      assignee: 'sam',
      custom: { 'f-aisle': 'Fruit and Veg', 'f-quantity': '6', 'f-shop': 'Market' },
    },
    {
      type: 'sh-item',
      status: 'sh-basket',
      title: 'Butter',
      assignee: 'sam',
      custom: { 'f-aisle': 'Dairy and Eggs', 'f-quantity': '1', 'f-shop': 'Supermarket' },
    },
    {
      type: 'sh-item',
      status: 'sh-done',
      title: 'Coffee beans',
      custom: { 'f-aisle': 'Cupboard', 'f-quantity': '1 kg', 'f-shop': 'Online' },
    },
    {
      type: 'sh-item',
      status: 'sh-done',
      title: 'Frozen peas',
      custom: { 'f-aisle': 'Frozen', 'f-quantity': '1 bag', 'f-shop': 'Supermarket' },
    },
    {
      type: 'sh-item',
      status: 'sh-done',
      title: 'Sparkling water',
      custom: { 'f-aisle': 'Drinks', 'f-quantity': '6 bottles', 'f-shop': 'Supermarket' },
    },
  ],

  // Leo and Ana's list of things to do one day, a few booked and a couple already done.
  'bucket-list': [
    {
      type: 'bk-idea',
      status: 'bk-want',
      title: 'See the Northern Lights in Tromsø',
      description: 'Best between late September and March; three nights to be safe.',
      assignee: 'leo',
      custom: { 'f-group': 'Travel' },
      dates: { 'f-date': 50 },
    },
    {
      type: 'bk-idea',
      status: 'bk-want',
      title: 'Walk the last 100 km of the Camino',
      assignee: 'ana',
      custom: { 'f-group': 'Travel' },
    },
    {
      type: 'bk-idea',
      status: 'bk-booked',
      title: 'Learn to scuba dive in the Red Sea',
      assignee: 'leo',
      custom: { 'f-group': 'Adventure' },
      dates: { 'f-date': 45 },
      checklist: [
        ['Medical form signed', true],
        ['Flights booked', true],
        ['Dive school paid', false],
      ],
    },
    {
      type: 'bk-idea',
      status: 'bk-want',
      title: 'Run a half marathon',
      assignee: 'ana',
      custom: { 'f-group': 'Adventure' },
      checklist: [
        ['Pick a race', false],
        ['Twelve-week plan', false],
      ],
    },
    {
      type: 'bk-idea',
      status: 'bk-want',
      title: 'Eat our way round a night market in Taipei',
      assignee: 'leo',
      custom: { 'f-group': 'Food' },
    },
    {
      type: 'bk-idea',
      status: 'bk-done',
      title: 'Take a pasta-making class in Bologna',
      assignee: 'ana',
      custom: { 'f-group': 'Food' },
      dates: { 'f-date': -40, 'f-completed-on': -40 },
    },
    {
      type: 'bk-idea',
      status: 'bk-booked',
      title: 'A weekend pottery course',
      assignee: 'ana',
      custom: { 'f-group': 'Learning' },
      dates: { 'f-date': 20 },
    },
    {
      type: 'bk-idea',
      status: 'bk-want',
      title: 'Learn enough piano to play one song',
      assignee: 'leo',
      custom: { 'f-group': 'Learning' },
    },
    {
      type: 'bk-idea',
      status: 'bk-done',
      title: 'See Hamilton in the West End',
      assignee: 'leo',
      custom: { 'f-group': 'Culture' },
      dates: { 'f-date': -120, 'f-completed-on': -120 },
    },
    {
      type: 'bk-idea',
      status: 'bk-want',
      title: 'Volunteer at the city marathon’s water station',
      assignee: 'ana',
      custom: { 'f-group': 'Giving Back' },
      dates: { 'f-date': 60 },
    },
  ],
};
