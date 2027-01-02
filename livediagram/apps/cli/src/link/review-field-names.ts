// What each stored field is called in the pull request comment, and the words of it worth quoting
// (docs/specs/027-repositories/blueprints/link-review.md "Details"). Pure data. Typed by the element field table and by
// `Tab`, so a field added to either fails the build here until it has a plain name, the one a person would use in the
// editor, or `null`: "other details". Whether a field shows in a picture is never said here; the renderer is asked.
// Fields with one name are one change.

import { isRecord, type ELEMENT_FIELD_NAMES, type Element, type Tab } from '@livediagram/document';

// What a value's words may need: names for the ids it holds.
export type NameLookup = {
  element: (id: string) => string | null;
  tab: (id: string) => string | null;
  layer: (id: string) => string | null;
};

// `name` alone quotes text, numbers and lists of texts as they are; `words` says otherwise, null for nothing to quote.
export type FieldWords = {
  name: string;
  words?: (value: unknown, names: NameLookup) => string | null;
};

type ElementField = (typeof ELEMENT_FIELD_NAMES)[Element['type']][number];
// The fields a tab read adds beside the tab (apps/api's TabRowFields): a revision, a time or the document's id changes
// with every save and says nothing of the tab.
export const TAB_SYNC_FIELDS: ReadonlySet<string> = new Set(['rev', 'updatedAt', 'documentId']);
type TabField = Exclude<keyof Tab, 'id' | 'elements'> | 'orderIndex';

const field = (name: string): FieldWords => ({ name });
const unquoted = (name: string): FieldWords => ({ name, words: () => null });
const named = (name: string, kind: keyof NameLookup): FieldWords => ({
  name,
  words: (value, names) => (typeof value === 'string' ? names[kind](value) : null),
});

const textOf = (value: unknown, key: string): string | null => {
  const text = isRecord(value) ? value[key] : null;
  return typeof text === 'string' && text !== '' ? text : null;
};

// A link by its address, or the tab or document it opens.
function linkWords(value: unknown, names: NameLookup): string | null {
  const tabId = textOf(value, 'tabId');
  const tab = tabId === null ? null : names.tab(tabId);
  return textOf(value, 'url') ?? textOf(value, 'name') ?? (tab === null ? null : `tab ${tab}`);
}

// An assigned action by its name and whose it is.
function actionWords(value: unknown): string | null {
  const name = textOf(value, 'name');
  const person = isRecord(value) ? textOf(value.assignee, 'name') : null;
  return name !== null && person !== null ? `${name} (${person})` : name;
}

const listOf =
  (words: (value: unknown) => string | null) =>
  (value: unknown): string | null =>
    (Array.isArray(value) ? value.map(words) : []).filter((w) => w !== null).join(', ') || null;

export const ELEMENT_FIELD_WORDS: Record<ElementField, FieldWords | null> = {
  // An element is paired by its id, so an id never changes.
  id: null,
  type: field('kind'),
  shape: field('kind'),
  layerId: named('layer', 'layer'),
  addedBy: unquoted('who added it'),
  label: field('text'),
  richText: unquoted('text'),
  x: unquoted('position'),
  y: unquoted('position'),
  width: unquoted('size'),
  height: unquoted('size'),
  rotation: field('rotation'),
  locked: field('lock'),
  aspectLocked: field('aspect ratio lock'),
  fixedSize: field('fixed size'),
  opacity: field('opacity'),
  shadow: unquoted('shadow'),
  padding: unquoted('padding'),
  finish: field('finish'),
  // What sits on an element.
  note: field('note'),
  noteRich: unquoted('note'),
  link: { name: 'link', words: linkWords },
  commentThread: unquoted('comments'),
  action: { name: 'assigned action', words: actionWords },
  actions: { name: 'assigned actions', words: listOf(actionWords) },
  alt: field('alt text'),
  statusUrl: field('status link'),
  dataLink: unquoted('data link'),
  // Colours and lines.
  fillColor: field('fill colour'),
  fillSwatch: unquoted('fill colour choice'),
  themeLockFill: field('keeping its fill colour when the theme changes'),
  strokeColor: field('outline colour'),
  strokeSwatch: unquoted('outline colour choice'),
  strokeWidth: field('outline width'),
  strokeStyle: field('outline style'),
  borderRadius: field('corner radius'),
  accentEdge: field('accent edge'),
  accentEdgeColor: field('accent edge colour'),
  colorPreset: unquoted('colour preset'),
  penColour: field('pen colour'),
  headerFill: field('header colour'),
  headerSize: field('header size'),
  headerTextColor: field('header text colour'),
  titleOrientation: field('title direction'),
  // Text.
  textColor: field('text colour'),
  textSwatch: unquoted('text colour choice'),
  themeLockText: field('keeping its text colour when the theme changes'),
  penTextColour: field('pen text colour'),
  textSize: field('text size'),
  textAlignX: field('text alignment'),
  textAlignY: field('vertical text alignment'),
  textBold: field('bold'),
  textItalic: field('italic'),
  textUnderline: field('underline'),
  textStrikethrough: field('strikethrough'),
  font: field('font'),
  sizing: field('text box sizing'),
  textScale: field('text scale'),
  letterSpacing: field('letter spacing'),
  fontWeight: field('text weight'),
  textCase: field('text case'),
  textArc: field('text arc'),
  // Movement.
  animation: field('animation'),
  animationSpeed: field('animation speed'),
  animationRepeat: field('animation repeat'),
  textAnimation: field('text animation'),
  textAnimationSpeed: field('text animation speed'),
  textAnimationRepeat: field('text animation repeat'),
  iconAnimation: field('icon animation'),
  iconAnimationSpeed: field('icon animation speed'),
  iconAnimationRepeat: field('icon animation repeat'),
  progressAnim: field('progress animation'),
  progressAnimSpeed: field('progress animation speed'),
  progressAnimRepeat: field('progress animation repeat'),
  ratingAnim: field('rating animation'),
  ratingAnimSpeed: field('rating animation speed'),
  ratingAnimRepeat: field('rating animation repeat'),
  pieAnim: field('chart animation'),
  pieAnimSpeed: field('chart animation speed'),
  pieAnimRepeat: field('chart animation repeat'),
  sankeyAnim: field('diagram animation'),
  sankeyAnimSpeed: field('diagram animation speed'),
  sankeyAnimRepeat: field('diagram animation repeat'),
  sequenceAnim: field('sequence animation'),
  sequenceAnimSpeed: field('sequence animation speed'),
  sequenceAnimRepeat: field('sequence animation repeat'),
  conceptAnim: field('animation'),
  conceptAnimSpeed: field('animation speed'),
  conceptAnimRepeat: field('animation repeat'),
  // Icons, markers and pictures.
  iconId: field('icon'),
  iconMode: field('what the icon acts as'),
  iconSize: field('icon size'),
  iconWeight: field('icon weight'),
  iconPosition: field('icon position'),
  stickerId: field('sticker'),
  marker: unquoted('marker'),
  markerSize: field('marker size'),
  bpmn: unquoted('process symbol'),
  imageId: unquoted('image'),
  linkedFile: { name: 'file', words: (value) => textOf(value, 'name') },
  originalImageId: unquoted('original image'),
  naturalWidth: unquoted('image size'),
  naturalHeight: unquoted('image size'),
  objectFit: field('image fit'),
  emptyFaceArea: null,
  heroCaption: unquoted('caption card'),
  credit: unquoted('image credit'),
  // What a shape holds or belongs to.
  container: field('acting as a container'),
  attachedTo: named('what it is attached to', 'element'),
  attachAt: unquoted('where it is attached'),
  pointerAnchor: unquoted('pointer side'),
  pointerTip: unquoted('pointer tip'),
  mindParentId: named('parent in the mind map', 'element'),
  mindFlow: field('branching'),
  mindSpacing: field('mind map spacing'),
  mindLook: unquoted('mind map style'),
  flowchartId: null,
  flowDirection: field('flowchart direction'),
  flowLaneId: named('lane', 'element'),
  esKind: field('event storming kind'),
  esDraft: field('draft'),
  // Cards, pages and web pieces.
  pageTitle: field('title'),
  pageSubtitle: field('subtitle'),
  cardMedia: unquoted('card picture'),
  cardHeader: field('card header'),
  tags: field('tags'),
  chipLook: unquoted('chip style'),
  hubSpokes: field('spokes'),
  stats: unquoted('figures'),
  processSteps: field('steps'),
  navLinks: field('menu items'),
  checklistItems: unquoted('checklist'),
  meta: unquoted('link preview'),
  embedProvider: field('embed kind'),
  liveItem: unquoted('live item'),
  liveName: field('live item name'),
  livePoster: unquoted('live item picture'),
  liveTab: unquoted('live item tab'),
  liveTabFixed: field('staying on one tab'),
  stackDirection: field('layout direction'),
  stackAlign: field('layout alignment'),
  stackGap: field('layout gap'),
  stackPadding: field('layout padding'),
  stackColumns: field('layout columns'),
  // Data pieces.
  progress: field('progress'),
  rating: field('rating'),
  railCount: field('step count'),
  railLabels: field('step labels'),
  stepSequence: field('play in order'),
  pieSlices: unquoted('chart data'),
  lineCategories: field('chart categories'),
  lineSeries: unquoted('chart data'),
  chartLegend: field('chart key'),
  chartLegendPosition: field('chart key position'),
  chartValues: field('chart values'),
  chartAxis: field('chart axis'),
  chartVariant: field('chart type'),
  chartPalette: field('chart colours'),
  chartSheetSource: unquoted('linked sheet'),
  chartSheetPending: null,
  legendItems: unquoted('key items'),
  keyRows: unquoted('key items'),
  keyMeanings: unquoted('key meanings'),
  sankeyFlows: unquoted('flows'),
  sankeyNodes: unquoted('flow nodes'),
  sankeyLinkColor: field('flow colours'),
  sankeyAlign: field('flow alignment'),
  sankeyValueLabel: field('flow values'),
  sankeyUnit: field('unit'),
  sankeyLeftover: field('leftovers'),
  sankeyLeftoverName: field('leftover name'),
  sequenceParticipants: unquoted('sequence participants'),
  sequenceMessages: unquoted('sequence messages'),
  sequenceNumbered: field('numbered messages'),
  conceptRows: unquoted('rows'),
  pyramidVariant: field('pyramid style'),
  entityFields: unquoted('fields'),
  boundaryStyle: unquoted('boundary style'),
  code: field('code'),
  codeLanguage: field('code language'),
  codeTheme: field('code theme'),
  codeWrap: field('code wrapping'),
  // Tables.
  cells: unquoted('table cells'),
  cellStyles: unquoted('cell styles'),
  headerRow: field('header row'),
  headerColumn: field('header column'),
  zebra: field('striped rows'),
  tablePreset: unquoted('table style'),
  colWidths: unquoted('column widths'),
  rowHeights: unquoted('row heights'),
  // Drawing and paths.
  packedPoints: unquoted('drawing'),
  nodes: unquoted('path points'),
  subpaths: unquoted('path points'),
  closed: field('closed outline'),
  pen: unquoted('pen'),
  penWidth: field('pen width'),
  streamline: field('smoothing'),
  straightEdges: field('straight edges'),
  // Arrows.
  from: unquoted('start'),
  to: unquoted('end'),
  arrowEnds: field('arrowheads'),
  arrowheadColor: field('arrowhead colour'),
  arrowheadSize: field('arrowhead size'),
  arrowheadShape: field('arrowhead shape'),
  arrowheadStartShape: field('start arrowhead shape'),
  arrowStyle: field('arrow style'),
  routeBehind: field('passing behind shapes'),
  exactStart: field('exact start point'),
  exactEnd: field('exact end point'),
  flow: field('flow animation'),
  flowSpeed: field('flow speed'),
  flowRepeat: field('flow repeat'),
  curveOffset: unquoted('bend'),
  curvePoints: unquoted('bend'),
  elbowOffset: unquoted('bend'),
  labelOffset: unquoted('label position'),
  labelMaxWidth: field('label width'),
  labelFill: field('label background'),
  // Workshop pieces.
  mode: field('selection mode'),
  reaction: unquoted('reaction'),
  session: unquoted('session button'),
  revealed: field('reveal'),
  pickerSource: unquoted('picker source'),
  pickerOptions: field('picker options'),
  pickerResult: field('picker result'),
  pickerRemoveDrawn: field('remove once drawn'),
  pickerDrawn: field('already drawn'),
  pickerRolledAt: null,
  responses: unquoted('answers'),
  responsesRevealed: field('answers shown'),
  estimateScale: field('estimate scale'),
  ideaCards: unquoted('ideas'),
  ideaCardIds: null,
  ideasRevealed: field('ideas shown'),
  qaNotes: unquoted('questions'),
  qaRev: null,
  collabRound: null,
  agendaItems: unquoted('agenda'),
  agendaCurrent: unquoted('current agenda item'),
  agendaTimerStartedAt: null,
  decisionStatus: field('decision status'),
  decisionDate: field('decision date'),
  decisionDrivers: field('decision drivers'),
  rollCall: unquoted('roll call'),
  quizOptions: field('quiz options'),
  quizCorrect: unquoted('correct answer'),
  quizSeconds: field('quiz time'),
  quizStartedAt: null,
  quizLockedAt: null,
  quizRevealed: field('quiz answer shown'),
  quizFootprint: null,
  // Retired elements keep these; no editor shows them.
  portalTarget: null,
  chairFacing: null,
  roomDoor: null,
};

export const TAB_FIELD_WORDS: Record<TabField, FieldWords | null> = {
  name: field('name'),
  targetName: field('connected file’s name'),
  orderIndex: {
    name: 'place among the tabs',
    words: (value) => (typeof value === 'number' ? String(value + 1) : null),
  },
  folder: field('folder'),
  folderColor: field('folder colour'),
  kind: field('kind'),
  opensIn: field('mode it opens in'),
  description: field('alt text'),
  locked: field('lock'),
  theme: field('theme'),
  font: field('font'),
  finish: field('finish'),
  defaultTextSize: field('text size for new shapes'),
  backgroundPattern: field('background pattern'),
  backgroundColor: field('background colour'),
  backgroundOpacity: field('background opacity'),
  patternColor: field('pattern colour'),
  backgroundPatternScale: field('pattern size'),
  backgroundAnimationSpeed: field('pattern speed'),
  customColours: field('custom colours'),
  tagColours: unquoted('tag colours'),
  layers: { name: 'layers', words: listOf((layer) => textOf(layer, 'name')) },
  timer: unquoted('timer'),
  vote: unquoted('vote'),
  sources: unquoted('source files'),
  esLanesSettled: null,
  templateChosen: null,
};
