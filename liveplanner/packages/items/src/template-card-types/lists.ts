// The list templates' own card types (docs/specs/026-plan/plan-templates.md "Card types a template makes"): Reminders,
// Shopping List and Bucket List, the lists people tick off in Rows (board-layouts.md "Templates"). Pure data.
import type { ItemTypeDef } from '../item-types';
import { checklist, choice, completedOn, date, detailed, template, text } from './kit';

// ---- Reminders: what to remember, and when ---------------------------------------------------------------------------

const RM: ItemTypeDef[] = [
  {
    id: 'rm-reminder',
    label: 'Reminder',
    newTitle: 'New reminder',
    glyph: 'bell',
    color: '#ea580c',
    fields: [
      'title',
      'description',
      'status',
      'assignee',
      'priority',
      'f-list',
      'due',
      'checklist',
      'labels',
    ],
    custom: [choice('f-list', 'List', ['Home', 'Work', 'Errands', 'Family', 'Health'])],
    display: detailed(['f-list'], ['due']),
    templates: [
      template('tp-health-appointment', 'Appointment', {
        'f-list': 'Health',
        description: 'Where, when, and what to bring:',
        checklist: checklist([['Booked'], ['In the calendar'], ['Directions checked']]),
      }),
      template('tp-bill', 'Bill to Pay', {
        'f-list': 'Home',
        description: 'Who to pay, how much and the reference:',
        labels: ['bills'],
      }),
    ],
  },
];

// ---- Shopping List: what to buy, by aisle ------------------------------------------------------------------------------

const SH: ItemTypeDef[] = [
  {
    id: 'sh-item',
    label: 'Item',
    newTitle: 'New item',
    glyph: 'cart',
    color: '#16a34a',
    fields: [
      'title',
      'description',
      'status',
      'assignee',
      'f-aisle',
      'f-quantity',
      'f-shop',
      'checklist',
      'labels',
    ],
    custom: [
      choice('f-aisle', 'Aisle', [
        'Fruit and Veg',
        'Bakery',
        'Dairy and Eggs',
        'Meat and Fish',
        'Cupboard',
        'Frozen',
        'Drinks',
        'Household',
      ]),
      text('f-quantity', 'Quantity'),
      choice('f-shop', 'Shop', ['Supermarket', 'Market', 'Pharmacy', 'Online']),
    ],
    display: detailed(['f-quantity', 'f-shop']),
    templates: [
      template('tp-recipe', 'Recipe', {
        description: 'What it is for, and how many it feeds:',
        checklist: checklist([['Check the cupboard first']]),
        labels: ['recipe'],
      }),
    ],
  },
];

// ---- Bucket List: the things to do one day ------------------------------------------------------------------------------

const BK: ItemTypeDef[] = [
  {
    id: 'bk-idea',
    label: 'Idea',
    newTitle: 'New idea',
    glyph: 'sparkle',
    color: '#db2777',
    fields: [
      'title',
      'description',
      'status',
      'assignee',
      'f-group',
      'f-date',
      'f-completed-on',
      'checklist',
      'labels',
    ],
    custom: [
      choice('f-group', 'Group', [
        'Travel',
        'Adventure',
        'Food',
        'Learning',
        'Culture',
        'Giving Back',
      ]),
      date('f-date', 'Date'),
      completedOn('Done On'),
    ],
    display: detailed(['f-group'], ['f-date']),
    templates: [
      template('tp-big-trip', 'Big Trip', {
        'f-group': 'Travel',
        description: 'Where, when and who with:',
        checklist: checklist([['Budget set'], ['Time off booked'], ['Travel booked']]),
      }),
      template('tp-new-skill', 'New Skill', {
        'f-group': 'Learning',
        description: 'What good looks like, and how long it takes:',
        checklist: checklist([['Course or teacher found'], ['First lesson booked']]),
      }),
    ],
  },
];

export const LIST_TYPES: readonly ItemTypeDef[] = [...RM, ...SH, ...BK];
