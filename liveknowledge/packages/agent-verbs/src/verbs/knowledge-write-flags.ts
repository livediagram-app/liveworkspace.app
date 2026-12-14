// What `write` and `new` take beyond the Markdown (docs/specs/024-agents/knowledgebase-for-agents.md "CLI"): a page's
// cover (page-surface.md "The cover") as flags, and the item in another app the writing came from (send-to-knowledge.md
// "Agents") as one `<app>:<itemId>[:<tabId>]` word. Each is checked by the schema write_page and create_page take, so
// the CLI and the MCP refuse the same values.
import { z } from 'zod';
import type { AgentCover } from '@liveknowledge/api-schema';
import { VerbRefusal } from '../define';
import { pageCover, sentFromItem } from '../mcp/knowledge-schema';

export const coverFlags = {
  coverImage: z.string().optional().describe('Cover: a picture id (image ls)'),
  coverFocus: z.coerce.number().optional().describe('Its part shown, 0 top to 100 foot'),
  coverGradient: z.string().optional().describe('Cover: theme-dawn to theme-ink'),
  coverAnimated: z.string().optional().describe('Cover: aurora, waves and more'),
  coverColouring: z.string().optional().describe('Its colouring (deep, night...)'),
  coverSpeed: z.coerce.number().optional().describe('Its speed, 1 its own'),
  noCover: z.boolean().optional().describe('Remove the cover'),
};
type CoverFlags = { [K in keyof typeof coverFlags]?: z.infer<(typeof coverFlags)[K]> };

export const sentFromFlag = z
  .string()
  .optional()
  .describe('The item it came from: <app>:<itemId>[:<tabId>]');

function refuse(message: string, hint: string): never {
  throw new VerbRefusal({ status: 400, code: 'usage', message, hint });
}
const COVER_HINT = 'liveknowledge write <kb> <page> --cover-gradient theme-dawn';

/** The cover the flags set: undefined for none given, null for --no-cover. */
export function coverOf(input: CoverFlags): Exclude<AgentCover, null> | null | undefined {
  const kinds = [input.coverImage, input.coverGradient, input.coverAnimated].filter(
    (k) => k !== undefined,
  ).length;
  if (input.noCover) {
    if (kinds > 0)
      refuse('--no-cover takes no other cover flag', 'liveknowledge write <kb> <page> --no-cover');
    return null;
  }
  if (kinds > 1)
    refuse('one cover at a time: --cover-image, --cover-gradient or --cover-animated', COVER_HINT);
  if (input.coverFocus !== undefined && input.coverImage === undefined)
    refuse('--cover-focus goes with --cover-image', COVER_HINT);
  if (
    (input.coverColouring !== undefined || input.coverSpeed !== undefined) &&
    input.coverAnimated === undefined
  )
    refuse('--cover-colouring and --cover-speed go with --cover-animated', COVER_HINT);
  const cover =
    input.coverImage !== undefined
      ? {
          kind: 'image',
          imageId: input.coverImage,
          ...(input.coverFocus !== undefined ? { focus: input.coverFocus } : {}),
        }
      : input.coverGradient !== undefined
        ? { kind: 'gradient', preset: input.coverGradient }
        : input.coverAnimated !== undefined
          ? {
              kind: 'animated',
              preset: input.coverAnimated,
              ...(input.coverColouring !== undefined ? { colouring: input.coverColouring } : {}),
              ...(input.coverSpeed !== undefined ? { speed: input.coverSpeed } : {}),
            }
          : undefined;
  if (cover === undefined) return undefined;
  const checked = pageCover.safeParse(cover);
  if (!checked.success) {
    const issue = checked.error.issues[0]!;
    refuse(`cover ${issue.path.join('.')}: ${issue.message}`, COVER_HINT);
  }
  return checked.data;
}

/** `<app>:<itemId>[:<tabId>]` as sentFrom takes it. */
export function sentFromOf(word: string | undefined): z.infer<typeof sentFromItem> | undefined {
  if (word === undefined) return undefined;
  const [app, itemId, tabId, ...rest] = word.split(':');
  const checked = sentFromItem.safeParse({
    app,
    itemId,
    ...(tabId !== undefined ? { tabId } : {}),
  });
  if (rest.length > 0 || !checked.success)
    refuse(
      `--sent-from is <app>:<itemId>[:<tabId>], the app one of ${sentFromItem.shape.app.options.join(', ')}`,
      'liveknowledge write <kb> <page> page.md --sent-from livediagram:3f9c2a71',
    );
  return checked.data;
}

/** The cover as one phrase of read's footer. */
export function coverWords(cover: Exclude<AgentCover, null>): string {
  if (cover.kind === 'image')
    return `picture ${cover.imageId}${cover.focus !== undefined ? ` at ${cover.focus}` : ''}`;
  if (cover.kind === 'gradient') return `gradient ${cover.preset}`;
  const more = [
    ...(cover.colouring ? [cover.colouring] : []),
    ...(cover.speed !== undefined ? [`speed ${cover.speed}`] : []),
  ];
  return `animated ${cover.preset}${more.length ? ` (${more.join(', ')})` : ''}`;
}

/** What the api said of the link back, as a line. */
export const sentFromLine = (answer: 'recorded' | 'not recorded'): string =>
  answer === 'recorded'
    ? 'sent from: the link back was recorded'
    : 'sent from: not recorded (an item you cannot read); the page was still written';
