// The C4 model's first two levels (docs/specs/008-canvas/canvas-and-palette.md "Templates"), drawn for Plateful, the
// food-delivery app every technical starter describes (template-builders-technical-kit.ts):
//   - C4 System Context: the people who use the ordering platform along the top, the platform in the middle, the
//     systems it depends on along the bottom, every relationship a labelled arrow saying what flows and how.
//   - C4 Container Diagram: the same platform opened up, a system boundary holding its apps, services and stores, each
//     naming its technology, with the order's path drawn flowing.
// The third level, the Component Diagram, is template-builders-c4-component.ts, built from the parts exported here.
// C4's own palette (c4-look.ts): people a deep blue, the system in focus a mid blue, everything outside it grey. Every
// card keeps its fill and its ink under every theme (themeLockFill, themeLockText), so its text always reads. The key, the
// header and the boundary are the scaffold; the cards and arrows the content.
//
// Pure: takes a centre (cx, cy), returns a fresh Element[].

import {
  C4_LOOK,
  c4CardFields,
  c4DatabaseFields,
  createPinnedArrow,
  createShape,
  createText,
  type Anchor,
  type Element,
} from '@livediagram/document';
import { TEMPLATE_CONTENT_LAYER_ID, TEMPLATE_SCAFFOLD_LAYER_ID } from './template-layers';
import { TECH_HEADER_H, TECH_MUTED, techHeader } from './template-builders-technical-kit';

type Node = Extract<Element, { type: 'shape' }>;

// C4's palette, one copy for the templates, the palette's C4 tiles and a graph's c4 style (@livediagram/document).
export const C4 = C4_LOOK;
type C4Kind = Exclude<keyof typeof C4, 'database'>;

// One C4 element: a card with its glyph in a badge, its name as the title, its type as the meta line ("Person",
// "Go", a container's technology) and what it does as the body.
export function c4Card(
  kind: C4Kind,
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  type: string,
  body: string,
  iconId: string = C4[kind].icon,
): Node {
  const { tags: _tags, ...base } = createShape('card', x, y);
  return { ...base, width: w, height: h, ...c4CardFields(kind, name, type, body, iconId) };
}

// A store drawn as a cylinder, as C4 draws a database or a queue: its name over its technology.
export function c4Store(
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  tech: string,
): Node {
  return { ...createShape('cylinder', x, y), width: w, height: h, ...c4DatabaseFields(name, tech) };
}

// A C4 boundary: a system opened into its containers, or a container into its components. Its name sits bold in the
// bottom-left corner over its type in brackets, as the C4 model draws one, so the builder leaves C4_BOUNDARY_FOOT
// clear under its last row.
export const C4_BOUNDARY_FOOT = 80;
export function c4Boundary(
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  type: string,
): Node {
  return {
    ...createShape('boundary', x, y),
    width: w,
    height: h,
    label: name,
    pageSubtitle: type,
    boundaryStyle: 'c4',
    strokeStyle: 'long-dash',
    strokeColor: C4.system.fill,
    textColor: C4.system.fill,
  };
}

// A relationship: a pinned arrow labelled with what flows, then how ("Places orders · HTTPS").
export function c4Link(
  from: Node,
  fromA: Anchor,
  to: Node,
  toA: Anchor,
  label: string,
  extra: Partial<Extract<Element, { type: 'arrow' }>> = {},
): Element {
  return {
    ...createPinnedArrow(from.id, fromA, to.id, toA),
    label,
    textSize: 'sm',
    ...extra,
  };
}

// The key: a swatch per kind of element with its name, as scaffold (a sample is no node left out). In a row by
// default; `stacked` sets it one kind a line, so it fits a free corner beside the diagram rather than a row under it.
export const C4_KEY_STACKED_W = 200;
export const C4_KEY_STACKED_H = 34 + 3 * 32;
export function c4Key(
  x: number,
  y: number,
  kinds: readonly [keyof typeof C4, string][],
  stacked = false,
): Element[] {
  const sw = 40;
  const pitch = 196;
  const at = (i: number) => (stacked ? { x, y: y + i * 32 } : { x: x + i * pitch, y });
  const textW = stacked ? C4_KEY_STACKED_W - sw - 10 : pitch - sw - 20;
  return [
    {
      ...createText(x, y),
      width: 120,
      height: 28,
      label: 'Key',
      textSize: 'sm',
      textBold: true,
      textColor: TECH_MUTED,
      textAlignX: 'left',
    },
    ...kinds.flatMap(([kind, name], i): Element[] => [
      {
        ...createShape('square', at(i).x, at(i).y + 34),
        width: sw,
        height: 24,
        fillColor: C4[kind].fill,
        strokeColor: C4[kind].edge,
        themeLockFill: true,
      },
      {
        ...createText(at(i).x + sw + 10, at(i).y + 32),
        width: textW,
        height: 28,
        label: name,
        textSize: 'sm',
        textAlignX: 'left',
      },
    ]),
  ];
}

export const c4Layered = (scaffold: Element[], content: Element[]): Element[] => [
  ...scaffold.map((el) => ({ ...el, layerId: TEMPLATE_SCAFFOLD_LAYER_ID })),
  ...content.map((el) => ({ ...el, layerId: TEMPLATE_CONTENT_LAYER_ID })),
];

// A short relationship label's own wrap width: wide enough for "Gets routes, ETAs · REST" at 12px (141px measured)
// on one line, narrow enough to sit clear of the next arrow.
const C4_ONE_LINE_LABEL = 160;

// Level 1: who uses the platform and what it depends on. Three people above the platform's top anchors and three
// systems below its bottom ones, so every arrow drops straight. The fourth person stands at the top row's left end,
// past the platform's corner, and steps down into its side; the fourth system mirrors it at the bottom right. Neither
// widens the diagram past the rows, so it opens large on a desktop.
export function buildC4Context(cx: number, cy: number): Element[] {
  // Wide enough for "Payments provider" beside its badge.
  const cardW = 256;
  const cardH = 140;
  // A card's slot along the platform: the three cards over its quarter anchors with a clear gap between them.
  const pitch = 310;
  const sysW = 4 * pitch;
  const sysH = 156;
  // How far the side person and system stand past the platform's corners: their line steps down (or up) just
  // outside it.
  const sideStep = 40;
  const rowGap = 140;
  const headGap = 32;
  const totalW = sysW + 2 * (sideStep + cardW / 2);
  const totalH = TECH_HEADER_H + headGap + cardH + rowGap + sysH + rowGap + cardH;
  const left = cx - totalW / 2;
  const top = cy - totalH / 2;
  const peopleY = top + TECH_HEADER_H + headGap;
  const sysX = left + sideStep + cardW / 2;
  const sysY = peopleY + cardH + rowGap;
  const extY = sysY + sysH + rowGap;
  // The platform's top and bottom anchors sit at a quarter, a half and three quarters of its width.
  const at = (share: number) => sysX + sysW * share - cardW / 2;

  const platform = c4Card(
    'system',
    sysX,
    sysY,
    sysW,
    sysH,
    'Plateful Ordering Platform',
    'Software system',
    'Lets customers order from local restaurants, sends each order to the kitchen and a courier, and tracks it to the door.',
    'shopping-bag',
  );
  const customer = c4Card(
    'person',
    at(0.25),
    peopleY,
    cardW,
    cardH,
    'Customer',
    'Person',
    'Orders food on the app or the web.',
  );
  const courier = c4Card(
    'person',
    at(0.5),
    peopleY,
    cardW,
    cardH,
    'Courier',
    'Person',
    'Picks orders up and delivers them.',
  );
  const staff = c4Card(
    'person',
    at(0.75),
    peopleY,
    cardW,
    cardH,
    'Restaurant staff',
    'Person',
    'Accepts orders and marks them ready.',
  );
  const support = c4Card(
    'person',
    left,
    peopleY,
    cardW,
    cardH,
    'Support agent',
    'Person',
    'Sorts out refunds and late orders.',
  );
  const payments = c4Card(
    'external',
    at(0.25),
    extY,
    cardW,
    cardH,
    'Payments provider',
    'External system',
    'Takes card payments and refunds.',
    'credit-card',
  );
  const maps = c4Card(
    'external',
    at(0.5),
    extY,
    cardW,
    cardH,
    'Routing API',
    'External system',
    'Gives routes and arrival times.',
    'map',
  );
  const messages = c4Card(
    'external',
    at(0.75),
    extY,
    cardW,
    cardH,
    'Email and SMS',
    'External system',
    'Sends receipts and updates.',
    'mail',
  );
  const pos = c4Card(
    'external',
    left + totalW - cardW,
    extY,
    cardW,
    cardH,
    'Restaurant POS',
    'External system',
    'The till each kitchen already runs.',
    'receipt',
  );

  // A short label stays on one line: an up-and-down arrow's label wraps at 120px by default, which left "REST" or
  // "HTTPS" alone on a second line.
  const oneLine = { labelMaxWidth: C4_ONE_LINE_LABEL };
  // The side lines' labels ride their long upright run, clear of the platform's corner.
  const sideLabel = (t: number) => ({
    ...oneLine,
    arrowStyle: 'angled' as const,
    labelOffset: { t, offset: 0 },
  });
  const links: Element[] = [
    c4Link(customer, 's', platform, 'nnw', 'Places orders, tracks them · HTTPS'),
    c4Link(courier, 's', platform, 'n', 'Takes jobs, shares location · HTTPS'),
    c4Link(staff, 's', platform, 'nne', 'Accepts orders · HTTPS', oneLine),
    c4Link(support, 's', platform, 'w', 'Refunds orders · HTTPS', sideLabel(0.4)),
    c4Link(platform, 'ssw', payments, 'n', 'Charges cards · REST', oneLine),
    c4Link(platform, 's', maps, 'n', 'Gets routes, ETAs · REST', oneLine),
    c4Link(platform, 'sse', messages, 'n', 'Sends updates · REST', oneLine),
    c4Link(platform, 'e', pos, 'n', 'Prints tickets · webhook', sideLabel(0.6)),
  ];

  const scaffold: Element[] = [
    ...techHeader(
      left,
      top,
      totalW,
      'Plateful · system context',
      'Level 1 of the C4 model. People at the top, the system in the middle, what it depends on below. Every arrow says what flows and how.',
    ),
    // The key stands in the bottom row's free left corner, under the support agent's line.
    ...c4Key(
      left,
      extY + (cardH - C4_KEY_STACKED_H) / 2,
      [
        ['person', 'Person'],
        ['system', 'Software system'],
        ['external', 'External system'],
      ],
      true,
    ),
  ];
  return c4Layered(scaffold, [
    platform,
    customer,
    courier,
    staff,
    support,
    payments,
    maps,
    messages,
    pos,
    ...links,
  ]);
}

// Level 2: the platform opened up. A system boundary holds the apps, the gateway, the services and the stores in
// three columns; the Courier and the Customer stand above it over their apps, the two external systems either side of
// the services. The stores sit under the middle and right columns, so the boundary's name takes the free bottom-left
// corner rather than a row of its own. The order's path (mobile app, gateway, order service, events, dispatch) flows.
export function buildC4Container(cx: number, cy: number): Element[] {
  // Inside, wide enough for "Dispatch service" beside its badge; outside, for "Payments provider".
  const cardW = 232;
  const sideW = 240;
  const cardH = 112;
  const pitch = 304;
  const rowPitch = 180;
  // Room outside the boundary for a side line's one-line label ("Charges · REST").
  const sideGap = 110;
  const pad = 34;
  const band = 44;
  const headGap = 20;
  const peopleGap = 76;
  // Under the stores, before the boundary's foot.
  const footPad = 28;
  const innerW = 2 * pitch + cardW;
  const boundW = innerW + 2 * pad;
  const totalW = sideW + sideGap + boundW + sideGap + sideW;
  const boundH = band + 3 * rowPitch + cardH + 8 + footPad;
  const totalH = TECH_HEADER_H + headGap + cardH + peopleGap + boundH;
  const left = cx - totalW / 2;
  const top = cy - totalH / 2;
  const peopleY = top + TECH_HEADER_H + headGap;
  const boundX = left + sideW + sideGap;
  const boundY = peopleY + cardH + peopleGap;
  const rightX = boundX + boundW + sideGap;
  const colX = (col: number) => boundX + pad + col * pitch;
  const rowY = (row: number) => boundY + band + row * rowPitch;

  const container = (
    col: number,
    row: number,
    name: string,
    tech: string,
    body: string,
    icon: string,
  ): Node => c4Card('container', colX(col), rowY(row), cardW, cardH, name, tech, body, icon);
  // A store is drawn as a cylinder, as C4 draws a database or a queue.
  const store = (col: number, row: number, name: string, tech: string): Node =>
    c4Store(colX(col), rowY(row) - 8, cardW, cardH + 16, name, tech);

  const courier = c4Card(
    'person',
    colX(0),
    peopleY,
    cardW,
    cardH,
    'Courier',
    'Person',
    'Delivers orders.',
  );
  const customer = c4Card(
    'person',
    colX(1),
    peopleY,
    cardW,
    cardH,
    'Customer',
    'Person',
    'Orders food and tracks it.',
  );
  const courierApp = container(
    0,
    0,
    'Courier app',
    'React Native',
    'Jobs and directions.',
    'map-pin',
  );
  const mobile = container(
    1,
    0,
    'Mobile app',
    'React Native',
    'Orders and live tracking.',
    'smartphone',
  );
  const web = container(2, 0, 'Web app', 'Next.js', 'Menus and checkout.', 'monitor');
  const gateway = container(
    1,
    1,
    'API gateway',
    'Node.js',
    'Signs requests in, routes them.',
    'shield',
  );
  const dispatch = container(
    0,
    2,
    'Dispatch service',
    'Go',
    'Matches orders to couriers.',
    'truck',
  );
  const orders = container(
    2,
    2,
    'Order service',
    'Go',
    'Prices, charges, records orders.',
    'shopping-bag',
  );
  const events = store(1, 3, 'Order events', 'Kafka topic');
  const db = store(2, 3, 'Orders database', 'PostgreSQL');
  const maps = c4Card(
    'external',
    left,
    rowY(2),
    sideW,
    cardH,
    'Routing API',
    'External system',
    'Routes and ETAs.',
    'map',
  );
  const payments = c4Card(
    'external',
    rightX,
    rowY(2),
    sideW,
    cardH,
    'Payments provider',
    'External system',
    'Card payments.',
    'credit-card',
  );

  const flowing = { flow: 'dots' } as const;
  const angled = { arrowStyle: 'angled' } as const;
  // Labels above the boundary sit clear of its edge; a side line's label sits outside it, clear of its dashed edge.
  const aboveBoundary = { labelOffset: { t: 0.3, offset: 0 } };
  const outside = { labelOffset: { t: 0.62, offset: 0 } };
  const links: Element[] = [
    c4Link(courier, 's', courierApp, 'n', 'Uses', aboveBoundary),
    c4Link(customer, 's', mobile, 'n', 'Uses', aboveBoundary),
    c4Link(customer, 'e', web, 'n', 'Uses · HTTPS', { ...angled, ...aboveBoundary }),
    c4Link(courierApp, 's', gateway, 'w', 'JSON · HTTPS', angled),
    c4Link(mobile, 's', gateway, 'n', 'JSON · HTTPS', flowing),
    c4Link(web, 's', gateway, 'e', 'JSON · HTTPS', angled),
    c4Link(gateway, 'se', orders, 'n', 'Place order · gRPC', { ...angled, ...flowing }),
    c4Link(gateway, 'sw', dispatch, 'n', 'Job updates · gRPC', angled),
    c4Link(orders, 's', db, 'n', 'Reads, writes · SQL'),
    c4Link(orders, 'w', events, 'n', 'OrderPlaced', { ...angled, ...flowing }),
    c4Link(events, 'w', dispatch, 's', 'Consumes', { ...angled, ...flowing }),
    c4Link(orders, 'e', payments, 'w', 'Charges · REST', outside),
    c4Link(dispatch, 'w', maps, 'e', 'Routes · REST', outside),
  ];

  // The C4 boundary: the platform's name in its bottom-left corner, under the dispatch service. The Order service card
  // links to the C4 Component Diagram's boundary of the same name when both are in one document (c4-levels.ts).
  const boundary = c4Boundary(
    boundX,
    boundY,
    boundW,
    boundH,
    'Plateful Ordering Platform',
    'Software system',
  );
  const scaffold: Element[] = [
    ...techHeader(
      left,
      top,
      totalW,
      'Plateful · containers',
      'Level 2 of the C4 model: the apps, services and stores inside the platform, each with its technology. The order’s path flows.',
    ),
    boundary,
    // The key takes the free corner over the Payments provider, level with the people.
    ...c4Key(
      rightX,
      peopleY + (cardH - C4_KEY_STACKED_H) / 2,
      [
        ['person', 'Person'],
        ['container', 'Container'],
        ['external', 'External system'],
      ],
      true,
    ),
  ];
  return c4Layered(scaffold, [
    customer,
    courier,
    web,
    mobile,
    courierApp,
    gateway,
    orders,
    dispatch,
    db,
    events,
    payments,
    maps,
    ...links,
  ]);
}
