import type { ReactNode } from 'react';
import { CatalogIconThumb } from '@liveworkspace/workbench/components/primitives/icon-glyph';
import type { ConnectorFlow } from '@livediagram/document';
import { Glyph } from '@livediagram/ui';
import { TILE_GLYPH_PX, type PaletteTileDef } from './types';

// The Shapes gallery's notation tiles (docs/specs/010-palette/palette-top-level-categories.md "The Shapes gallery's
// groups", Work Tracker 1965): UML, Entity Relationship, Network and Architecture's own shapes. Each places a kind the
// canvas already draws, exports and anchors: a shape variant (packages/document notation-variants.ts), an icon from
// the one catalogue, or the arrow armed in a notation's look (connector-looks.ts). The shapes a notation shares with
// another group (a cylinder, a cloud, the C4 tiles, the Entity) are those groups' own tiles, listed by id in
// shapes-sides.ts, never copied here. Their descriptions carry what people search for them by.

const UML = 'UML.';
const ER = 'Entity relationship diagram, ERD, data model, crow’s foot.';
const NETWORK = 'Network diagram, infrastructure.';
const ARCHITECTURE = 'Software architecture, cloud, system design.';

const glyph = (children: ReactNode) => (
  <Glyph size={TILE_GLYPH_PX} units={24}>
    {children}
  </Glyph>
);

// A shape tile: a variant of an existing kind.
const shape = (
  id: string,
  caption: string,
  kind: 'entity' | 'actor' | 'circle' | 'square' | 'diamond' | 'final-state',
  variant: string | undefined,
  description: string,
  art: ReactNode,
): PaletteTileDef => ({
  id,
  section: 'notations',
  label: `Add ${caption}`,
  caption,
  description,
  filled: true,
  action: { type: 'shape', kind, ...(variant ? { variant } : {}) },
  icon: glyph(art),
});

// A connector tile: the arrow tool armed in a notation's look.
const connector = (
  id: string,
  caption: string,
  flow: ConnectorFlow,
  description: string,
  art: ReactNode,
): PaletteTileDef => ({
  id,
  section: 'notations',
  label: `Add ${caption}`,
  caption,
  description,
  action: { type: 'arrow', flow },
  icon: glyph(art),
});

// An icon tile: a catalogue glyph placed as an icon element, its picture the catalogue's own.
const icon = (
  id: string,
  caption: string,
  iconId: string,
  description: string,
): PaletteTileDef => ({
  id,
  section: 'notations',
  label: `Add ${caption}`,
  caption,
  description,
  action: { type: 'icon', iconId },
  icon: <CatalogIconThumb iconId={iconId} />,
});

// The ER ends' line, a crow's foot or bar drawn over it at each end.
const ER_LINE = <path d="M3 12h18" />;
const ONE_LEFT = <path d="M6.5 8v8" />;
const ONE_RIGHT = <path d="M17.5 8v8" />;
const MANY_LEFT = <path d="M8.5 12 3 7.5M8.5 12 3 16.5" />;
const MANY_RIGHT = <path d="M15.5 12 21 7.5M15.5 12 21 16.5" />;

export const NOTATION_TILES: PaletteTileDef[] = [
  // --- UML ---------------------------------------------------------------------------------------------------------
  shape(
    'uml:class',
    'Class',
    'entity',
    'uml-class',
    `UML class. A name over its attributes and operations; edit the rows from its menu. Class diagram. ${UML}`,
    <>
      <rect x="3.5" y="3" width="17" height="18" rx="2" />
      <path d="M3.5 8.5h17M3.5 14.5h17M7 11.5h6M7 17.75h8" />
    </>,
  ),
  shape(
    'uml:actor',
    'Actor',
    'actor',
    undefined,
    `UML actor. A stick figure with its name beneath: someone or something using the system. Use case diagram, user, person. ${UML}`,
    <>
      <circle cx="12" cy="5" r="2.5" />
      <path d="M12 7.5v7M6.5 10.5h11M12 14.5l-4 6.5M12 14.5l4 6.5" />
    </>,
  ),
  shape(
    'uml:use-case',
    'Use Case',
    'circle',
    'uml-use-case',
    `UML use case. An ellipse naming something the system does for an actor. Use case diagram. ${UML}`,
    <ellipse cx="12" cy="12" rx="9.5" ry="5.5" />,
  ),
  shape(
    'uml:state',
    'State',
    'square',
    'uml-state',
    `UML state or action. A rounded box: a state in a state machine, a step in an activity diagram. ${UML}`,
    <rect x="3" y="6.5" width="18" height="11" rx="4" />,
  ),
  shape(
    'uml:initial',
    'Initial',
    'circle',
    'uml-initial',
    `UML initial node. A solid dot where a state machine or activity starts. Start state. ${UML}`,
    <circle cx="12" cy="12" r="5" fill="currentColor" />,
  ),
  shape(
    'uml:final',
    'Final',
    'final-state',
    'uml-final',
    `UML final node. A dot in a ring where a state machine or activity ends. End state. ${UML}`,
    <>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="4" fill="currentColor" />
    </>,
  ),
  shape(
    'uml:decision',
    'Decision',
    'diamond',
    'uml-decision',
    `UML decision or merge node. A small diamond where an activity branches or joins; its guards go on the lines. ${UML}`,
    <path d="M12 6 18 12 12 18 6 12Z" />,
  ),
  shape(
    'uml:fork',
    'Fork / Join',
    'square',
    'uml-fork',
    `UML fork or join. A solid bar where an activity splits into parallel flows or they meet again. Synchronisation bar. ${UML}`,
    <>
      <rect x="3" y="10.5" width="18" height="3" rx="0.5" fill="currentColor" />
      <path d="M12 4v6.5M7 13.5V20M17 13.5V20" />
    </>,
  ),
  connector(
    'uml:association',
    'Association',
    'uml-association',
    `UML association. A plain line between two classes, or an actor and a use case. ${UML}`,
    <path d="M3.5 12h17" />,
  ),
  connector(
    'uml:inheritance',
    'Inheritance',
    'uml-inheritance',
    `UML generalisation. A line with a hollow triangle at the parent class. Inheritance, extends, is-a. ${UML}`,
    <path d="M3 12h11.5M14.5 7.5 21 12l-6.5 4.5Z" />,
  ),
  connector(
    'uml:realization',
    'Realization',
    'uml-realization',
    `UML realisation. A dashed line with a hollow triangle at the interface a class implements. Implements. ${UML}`,
    <path d="M3 12h2.5M8 12h2.5M13 12h1.5M14.5 7.5 21 12l-6.5 4.5Z" />,
  ),
  connector(
    'uml:dependency',
    'Dependency',
    'uml-dependency',
    `UML dependency. A dashed line with an open head at what is used. Uses, include, extend. ${UML}`,
    <path d="M3 12h3M8.5 12h3M14 12h3M16 7.5 20.5 12 16 16.5" />,
  ),
  connector(
    'uml:aggregation',
    'Aggregation',
    'uml-aggregation',
    `UML aggregation. A hollow diamond at the whole: draw from the whole to its part. Has-a. ${UML}`,
    <path d="M2.5 12 6.5 8.5 10.5 12 6.5 15.5ZM10.5 12h11" />,
  ),
  connector(
    'uml:composition',
    'Composition',
    'uml-composition',
    `UML composition. A filled diamond at the whole, which owns its part: draw from the whole to the part. ${UML}`,
    <>
      <path d="M2.5 12 6.5 8.5 10.5 12 6.5 15.5Z" fill="currentColor" />
      <path d="M10.5 12h11" />
    </>,
  ),
  // --- Entity relationship -----------------------------------------------------------------------------------------
  shape(
    'erd:attribute',
    'Attribute',
    'circle',
    'erd-attribute',
    `ER attribute. An ellipse naming a property of an entity, joined to it by a line. Chen notation. ${ER}`,
    <ellipse cx="12" cy="12" rx="9" ry="6" />,
  ),
  shape(
    'erd:relationship',
    'Relationship',
    'diamond',
    'erd-relationship',
    `ER relationship. A diamond naming how two entities relate, between them. Chen notation. ${ER}`,
    <path d="M12 5 22 12 12 19 2 12Z" />,
  ),
  connector(
    'erd:one-to-one',
    'One to One',
    'er-one-to-one',
    `ER one-to-one relationship. A line with a bar at each end: each row has exactly one partner. ${ER}`,
    <>
      {ER_LINE}
      {ONE_LEFT}
      {ONE_RIGHT}
    </>,
  ),
  connector(
    'erd:one-to-many',
    'One to Many',
    'er-one-to-many',
    `ER one-to-many relationship. A bar at the one end, a crow's foot at the many: draw from the one to the many. ${ER}`,
    <>
      {ER_LINE}
      {ONE_LEFT}
      {MANY_RIGHT}
    </>,
  ),
  connector(
    'erd:many-to-many',
    'Many to Many',
    'er-many-to-many',
    `ER many-to-many relationship. A crow's foot at each end; a join table usually sits between. ${ER}`,
    <>
      {ER_LINE}
      {MANY_LEFT}
      {MANY_RIGHT}
    </>,
  ),
  connector(
    'erd:zero-or-many',
    'Zero or Many',
    'er-zero-or-many',
    `ER optional many relationship. A bar at the one end, a ring and a crow's foot at the zero-or-many end. ${ER}`,
    <>
      <path d="M3 12h8.5M15.5 12H21M17 12l4-4.5M17 12l4 4.5" />
      {ONE_LEFT}
      <circle cx="13.5" cy="12" r="2" />
    </>,
  ),
  // --- Network -----------------------------------------------------------------------------------------------------
  icon(
    'network:router',
    'Router',
    'router',
    `Router. Joins networks and routes traffic between them. Gateway, modem. ${NETWORK}`,
  ),
  icon(
    'network:switch',
    'Switch',
    'network-switch',
    `Network switch. Connects the devices on one network. LAN, hub, ethernet. ${NETWORK}`,
  ),
  icon(
    'network:firewall',
    'Firewall',
    'firewall',
    `Firewall. Guards the edge of a network. Security, WAF. ${NETWORK}`,
  ),
  icon(
    'network:server',
    'Server',
    'server',
    `Server. A host running services. Rack, machine, VM, backend. ${NETWORK} ${ARCHITECTURE}`,
  ),
  icon(
    'network:desktop',
    'Desktop',
    'monitor',
    `Desktop computer. A workstation on the network. PC, client, monitor. ${NETWORK}`,
  ),
  icon(
    'network:laptop',
    'Laptop',
    'laptop',
    `Laptop. A portable client on the network. Notebook, client. ${NETWORK}`,
  ),
  icon(
    'network:phone',
    'Phone',
    'smartphone',
    `Phone. A mobile device or app. Smartphone, mobile client. ${NETWORK} ${ARCHITECTURE}`,
  ),
  icon(
    'network:wireless',
    'Wireless',
    'wifi',
    `Wireless access point. Wi-Fi, WLAN, access point. ${NETWORK}`,
  ),
  icon(
    'network:internet',
    'Internet',
    'globe',
    `The internet. The public network beyond your own. Web, WAN, external. ${NETWORK} ${ARCHITECTURE}`,
  ),
  icon(
    'network:storage',
    'Storage',
    'hard-drive',
    `Storage. A disk, volume or NAS. Drive, SAN, backup. ${NETWORK}`,
  ),
  // --- Architecture ------------------------------------------------------------------------------------------------
  icon(
    'arch:load-balancer',
    'Load Balancer',
    'load-balancer',
    `Load balancer. Spreads requests across servers. Proxy, ingress, ALB. ${ARCHITECTURE}`,
  ),
  icon(
    'arch:queue',
    'Queue',
    'message-queue',
    `Message queue. Holds messages between services. Kafka, SQS, RabbitMQ, broker, events. ${ARCHITECTURE}`,
  ),
  icon(
    'arch:web-app',
    'Web App',
    'browser',
    `Web app. A site or single-page app in the browser. Frontend, client. ${ARCHITECTURE}`,
  ),
];
