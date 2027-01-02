// The site's own kinds in a template's picture (docs/specs/013-workspace/automations.md "Templates"): a word or two and
// an icon for each, beside the platform's for the kinds every app has. Read by the gallery's cards and by the small
// offers beside Publish and on the dashboard, so they are one picture.
import {
  ANSWER,
  ANSWER_CARD,
  CHANGE_PART,
  CHANGES_WAITING,
  CONNECTED_CHANGED,
  CONTACT_ANSWERED,
  isTimedStep,
  KINDS,
  NOT_REPLIED,
  PUBLISH_FAILED,
  PUBLISH_SITE,
  PUT_BACK,
  SHOW_NOTICE,
  SHOW_SECTION,
  SITE_PROBLEMS,
  SITE_PUBLISHED,
  SITE_UNPUBLISHED,
  stepAsks,
} from '@livesites/design/automations';
import { AGENT_CHANGED_EVENT, type ItemRuleBody } from '@liveworkspace/automations/item';
import { rulePicture, type PictureKinds } from '@liveworkspace/automations-ui/item/rule-picture';
import type { PictureStep } from '@liveworkspace/automations-ui/guided/types';
import { lucideGlyph } from '@liveworkspace/ui';
import {
  lucideCloudAlert,
  lucideEye,
  lucideGlobe,
  lucideHourglass,
  lucideInbox,
  lucideLink,
  lucideMegaphone,
  lucideMessageCircle,
  lucidePencilLine,
  lucideSparkles,
  lucideSquareKanban,
  lucideTextCursorInput,
  lucideTriangleAlert,
  lucideUndo2,
} from '@liveworkspace/icons/lucide';

const g = (path: Parameters<typeof lucideGlyph>[0]) => lucideGlyph(path, 16);

const SITE_PICTURES: PictureKinds = {
  triggers: {
    [SITE_PUBLISHED]: { label: 'Site Is Live', glyph: g(lucideGlobe) },
    [PUBLISH_FAILED]: { label: 'Publish Fails', glyph: g(lucideCloudAlert) },
    [CONNECTED_CHANGED]: {
      label: (t) => (t['moves'] ? 'Card Moves' : 'Article Changes'),
      glyph: g(lucideLink),
    },
    [CHANGES_WAITING]: { label: 'Edits Wait', glyph: g(lucideHourglass) },
    [CONTACT_ANSWERED]: { label: 'Form Sent', glyph: g(lucideInbox) },
    [AGENT_CHANGED_EVENT]: { label: 'Agent Edits', glyph: g(lucideSparkles) },
  },
  conditions: {
    [SITE_UNPUBLISHED]: { label: 'New Edits', glyph: g(lucidePencilLine) },
    [SITE_PROBLEMS]: {
      label: (c) => (c['not'] === true ? 'No Problems' : 'Problem Found'),
      glyph: g(lucideTriangleAlert),
    },
    [NOT_REPLIED]: { label: 'No Reply', glyph: g(lucideMessageCircle) },
    [ANSWER]: { label: 'What It Says', glyph: g(lucideMessageCircle) },
  },
  steps: {
    [PUBLISH_SITE]: { label: 'Publish', glyph: g(lucideGlobe) },
    [SHOW_NOTICE]: { label: 'Notice', glyph: g(lucideMegaphone) },
    [CHANGE_PART]: { label: 'New Words', glyph: g(lucideTextCursorInput) },
    [SHOW_SECTION]: { label: 'Section', glyph: g(lucideEye) },
    [PUT_BACK]: { label: 'Put Back', glyph: g(lucideUndo2) },
    [ANSWER_CARD]: { label: 'Card', glyph: g(lucideSquareKanban) },
  },
  // Only what changes the live site is asked about: a comment's words in a message go straight out.
  asksFirst: (step) => isTimedStep(step) && stepAsks(step),
  end: 'Put Back',
};

/** What a site's rule does, as a row of icons. */
export const sitePicture = (body: ItemRuleBody): PictureStep[] =>
  rulePicture(body, KINDS, SITE_PICTURES);
