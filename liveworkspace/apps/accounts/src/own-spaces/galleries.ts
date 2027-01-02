// Opening what was a personal gallery to the space it is in (liveworkspace/docs/specs/003-accounts/own-space.md "The
// gallery"). Where nobody else is in the space there is nobody to see it, and the warning before the first person is added
// says it. Where somebody is, its person is told by email first, and it opens a week later.
import { button, escapeHtml, frame, paragraph, workspaceBrand } from '../email-layout.ts';
import { sendEmail } from '../email.ts';
import { dayIn } from '../email-when.ts';
import type { Env } from '../env.ts';
import { readerTimeZone } from '../send-window.ts';
import type { OwnSpaceCall } from './services.ts';

const DAY = 24 * 60 * 60 * 1000;
/** How long someone has between being told and their pictures opening: to delete what they'd rather not share. */
export const GALLERY_NOTICE_MS = 7 * DAY;
// Pictures go on arriving marked as one person's (a guest's work joining the account), so each is looked at again.
const AGAIN_MS = DAY;
const PER_RUN = 50;

export function galleryOpensEmail(
  baseUrl: string,
  space: { id: string; name: string },
  day: string,
) {
  const subject = `Everyone in ${space.name} will see your picture gallery from ${day}`;
  const lines = [
    `${space.name} has other people in it. From ${day}, they’ll be able to browse every picture in its gallery, including the ones you uploaded before you shared it and ones no file uses.`,
    `If there’s a picture you’d rather they didn’t see, delete it before then. Pictures in files they can open are already visible to them.`,
  ];
  const href = `${baseUrl.replace(/\/+$/, '')}/explorer/team?id=${encodeURIComponent(space.id)}`;
  const footer = `You’re receiving this because you shared ${space.name}.`;
  return {
    subject,
    text: [...lines.flatMap((line) => [line, '']), `Open the Space: ${href}`, '', footer].join(
      '\n',
    ),
    html: frame(workspaceBrand({ BASE_URL: baseUrl }), {
      preheader: escapeHtml(lines[0]!),
      heading: escapeHtml(subject),
      body: `${lines.map((line, at) => paragraph(escapeHtml(line), at === 0 ? 0 : 16)).join('\n        ')}
        ${button('Open the Space', escapeHtml(href))}`,
      footer: escapeHtml(footer),
    }),
  };
}

type Due = {
  person_id: string;
  space_id: string;
  name: string;
  told: number | null;
  opened: number | null;
  others: number;
  email: string;
  verified: number;
  timeZone: string | null;
};

// A space every service has taken, that is open, and whose person is in it. A guest's has nobody else, nor a gallery here.
export const GALLERIES_DUE = `SELECT o.person_id, o.space_id, t.name, o.gallery_told_at AS told,
    o.gallery_opened_at AS opened, u.email, u.emailVerified AS verified, u.timeZone,
    EXISTS (SELECT 1 FROM team_member m WHERE m.teamId = o.space_id AND m.status = 'joined' AND m.userId != o.person_id) AS others
  FROM own_space o JOIN team t ON t.id = o.space_id AND t.deletedAt IS NULL JOIN "user" u ON u.id = o.person_id
  WHERE COALESCE(o.gallery_opened_at, 0) <= ?1 AND o.told_at IS NOT NULL
    AND (o.gallery_opened_at IS NOT NULL OR o.gallery_told_at IS NULL OR o.gallery_told_at <= ?2)
  ORDER BY COALESCE(o.gallery_opened_at, 0) LIMIT ?3`;

/** Opens what is due, and tells whoever is to be told first. One media can't take, or whose email fails, is tried again
 *  next run. */
export async function openGalleries(
  env: Env,
  call: OwnSpaceCall,
  now = Date.now(),
  send: typeof sendEmail = sendEmail,
): Promise<{ opened: number; told: number }> {
  const db = env.AUTH_DB;
  const { results } = await db
    .prepare(GALLERIES_DUE)
    .bind(now - AGAIN_MS, now - GALLERY_NOTICE_MS, PER_RUN)
    .all<Due>();
  const done = { opened: 0, told: 0 };
  for (const due of results) {
    // Opened while they were alone in it: the warning before anyone was added has said it since.
    if (due.others && due.opened === null && due.told === null) {
      // Nobody can be told at an address nobody has confirmed, so theirs stays as it is.
      if (due.verified && (await tell(env, due, now, send))) done.told++;
      continue;
    }
    const who = { personId: due.person_id, ownSpaceId: due.space_id };
    if (!(await call('media', 'open', who))) continue;
    await db
      .prepare('UPDATE own_space SET gallery_opened_at = ? WHERE person_id = ? AND space_id = ?')
      .bind(now, due.person_id, due.space_id)
      .run();
    done.opened++;
  }
  return done;
}

/** Claimed before it is sent, so two runs never send it twice, and let go when it wasn't. */
async function tell(env: Env, due: Due, now: number, send: typeof sendEmail): Promise<boolean> {
  const db = env.AUTH_DB;
  const claimed = await db
    .prepare(
      'UPDATE own_space SET gallery_told_at = ? WHERE person_id = ? AND space_id = ? AND gallery_told_at IS NULL',
    )
    .bind(now, due.person_id, due.space_id)
    .run();
  if (claimed.meta.changes !== 1) return false;
  const day = dayIn(now + GALLERY_NOTICE_MS, readerTimeZone(env, due.timeZone));
  try {
    await send(env, {
      to: due.email,
      ...galleryOpensEmail(env.BASE_URL, { id: due.space_id, name: due.name }, day),
    });
    return true;
  } catch (error) {
    await db
      .prepare('UPDATE own_space SET gallery_told_at = NULL WHERE person_id = ?')
      .bind(due.person_id)
      .run();
    console.error('[own-space] a gallery’s owner was not told', { error: String(error) });
    return false;
  }
}
