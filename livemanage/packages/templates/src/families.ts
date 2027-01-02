// What a job role says someone does, from its words alone (livemanage/docs/specs/006-person/journeys.md "Job role"). Nothing is looked up.
const ROLE_FAMILIES = [
  'engineering',
  'design',
  'product',
  'data',
  'sales',
  'marketing',
  'support',
  'operations',
  'hospitality',
  'retail',
  'healthcare',
  'education',
  'trades',
  'leadership',
] as const;
export type RoleFamily = (typeof ROLE_FAMILIES)[number];

/** The first that fits says what they do, so the narrower come first. Null is a line of work no journey is made for, whose
 *  words would otherwise read as another's. Leading people is found beside it. */
const FAMILY_WORDS: readonly [Exclude<RoleFamily, 'leadership'> | null, RegExp][] = [
  [
    null,
    /\b(data entry|(interior|fashion|floral|garden|landscape|jewellery|jewelry|set|costume) designer|landscape architect|(civil|mechanical|electrical|structural|chemical|environmental|biomedical|aerospace|process|sound|audio) engineer|^architect$|research scientist|environmental scientist)\b/i,
  ],
  [
    'data',
    /\b(data|(?<!(help desk|service desk|security) )analyst|analytics|scientist|machine learning)\b/i,
  ],
  [
    'education',
    /\b(teacher|headteacher|teaching|learning support|lecturer|professor|tutor|school principal|nursery|childcare|early years|educator|nanny)\b/i,
  ],
  [
    'healthcare',
    /\b(nurse|nursing|doctor|physician|surgeon|general practitioner|midwife|paramedic|carer|caregiver|care (assistant|worker|home)|healthcare|medical|clinical|dental|dentist|pharmac(y|ist)|physio(therapist)?|(?<!beauty )therapist|radiographer|veterinary|optician|optometrist|psychologist|support worker|social worker|laboratory|lab technician)\b/i,
  ],
  [
    'retail',
    /\b(retail|shop|store|stores|cashier|checkout|merchandiser|stock (associate|assistant|clerk)|sales (assistant|associate|advis[eo]r)|customer assistant|barber|hairdresser|beauty|beautician|florist)\b/i,
  ],
  [
    'hospitality',
    /\b(hotel|receptionist|front (desk|of house)|concierge|guest|hospitality|housekeep(er|ing)|chef|cook|kitchen|catering|restaurant|waiter|waitress|waiting staff|bar|bartender|barista|sommelier|cabin crew|flight attendant|tour guide|server(?! (engineer|admin|developer)))\b/i,
  ],
  [
    'trades',
    /\b(electrician|plumber|carpenter|joiner|bricklayer|builder|construction|roofer|plasterer|painter|decorator|welder|mechanic|labourer|laborer|site (supervisor|manager)|gardener|landscaper|cleaner|janitor|caretaker|driver|courier|forklift|warehouse|picker|packer|operative|production (worker|supervisor)|machinist|(gas|heating|hvac|maintenance|field|service) (engineer|technician))\b/i,
  ],
  [
    'sales',
    /\b(sales|account (manager|executive)|business development|(estate|real estate) agent)\b/i,
  ],
  [
    'marketing',
    /\b(marketing|content|brand|copywriter|writer|seo|social media|communications|public relations)\b/i,
  ],
  [
    'support',
    /\b(support|customer|success|service desk|help ?desk|call cent(re|er)|complaints)\b/i,
  ],
  ['design', /\b(design(er)?|ux|ui|researcher|illustrator)\b/i],
  [
    'engineering',
    /\b(engineer(ing)?|developer|programmer|cyber|devops|sre|qa|tester|architect|technician|technical lead)\b/i,
  ],
  ['product', /\b(product|project|programme|program|delivery|scrum)\b/i],
  [
    'operations',
    /\b(operations|hr|human resources|people partner|recruiter|recruitment|talent|finance|financial|accountant|accounts|auditor|bookkeeper|tax|compliance|office|admin(istrator|istrative)?|assistant|secretary|legal|paralegal|payroll|procurement|logistics|supply chain|facilities)\b/i,
  ],
];
const LEADS =
  /\b(head|director|lead|chief|vp|vice president|supervisor|school principal|c[eto]o|(engineering|operations|design|sales|marketing|support|office|hr|finance|team|general|hotel|restaurant|bar|catering|kitchen|front of house|guest services|store|shop|department|nurse|nursery|care home|practice|construction|site|warehouse|branch|area|regional|facilities|customer service) manager)\b/i;

export function familiesOf(role: string): RoleFamily[] {
  const does = FAMILY_WORDS.find(([, words]) => words.test(role))?.[0];
  return [...(does ? [does] : []), ...(LEADS.test(role) ? (['leadership'] as const) : [])];
}
