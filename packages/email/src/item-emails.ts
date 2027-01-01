// The emails every app sends about its item and its people's accounts (each product's
// docs/specs/014-identity/transactional-email.md): the words once, with the app's name, its noun and the lines only it
// writes bound by its email/templates.ts, which also keeps the emails only it has. Each builder returns
// { kind, subject, html }. Content only: never an item's contents, only the user's own account facts plus names the
// sender already chose. Everything a person wrote is escaped before it reaches the HTML.

import { accessGrantedParts, accessRequestedParts, type AccessLevel } from './access-request';
import {
  createEmailLayout,
  dueDayWords,
  mentionQuote,
  notificationSettingsUrl,
  subjectText,
  type EmailBrand,
  type EmailSection,
} from './layout';

/** The app's shell over its own env: its brand, the footer of an opt-out notification, and where one is turned off. */
export type EmailShell<Env> = {
  shell: (env: Env, section: EmailSection) => string;
  /** The reason plus a link to the settings where the recipient can turn the category off in one click. */
  manageNotificationsFooter: (env: Env, reason: string) => string;
  /** Where every opt-out category can be turned off, for the footer link and the List-Unsubscribe header. */
  profilePath: (env: Env) => string;
};

export function createEmailShell<Env>(
  brand: EmailBrand,
  baseUrl: (env: Env) => string,
): EmailShell<Env> {
  const layout = createEmailLayout(brand);
  return {
    shell: (env, section) => layout.shell(baseUrl(env), section),
    manageNotificationsFooter: (env, reason) =>
      layout.manageNotificationsFooter(baseUrl(env), reason),
    profilePath: (env) => notificationSettingsUrl(baseUrl(env)),
  };
}

export type ItemEmailBindings<Env, Joined extends string> = {
  shell: EmailShell<Env>;
  baseUrl: (env: Env) => string;
  /** The app's HTML escape. */
  escape: (text: string) => string;
  /** The app's name: `livediagram`. */
  product: string;
  /** Its word for an item: `canvas` and `canvases`. */
  noun: string;
  nouns: string;
  itemUrl: (env: Env, id: string) => string;
  /** Where the Inbox opens on an access request. */
  inboxUrl: (env: Env, requestId: string) => string;
  /** The joined email's telemetry token (`DocumentJoined`), a fixed literal. */
  joinedKind: Joined;
  /** Cuts a description or a note to its preview. */
  cut: (text: string, chars: number) => string;
  /** The closed account's email: what is free to start again ("The canvas"), and its button. */
  freeToStart: string;
  startText: string;
  /** Where whoever a link is shared with lands, ending the first share's email ("onto the canvas"). */
  jumpStraight: string;
};

export type ItemEmailKind =
  | 'Milestone'
  | 'FirstShare'
  | 'CommentNotification'
  | 'ActionAssigned'
  | 'ApprovalRequested'
  | 'AccessRequested'
  | 'AccessGranted'
  | 'Mentioned'
  | 'AccountDeleted';

export type ItemEmail<Kind extends string = ItemEmailKind> = {
  kind: Kind;
  subject: string;
  html: string;
  unsubscribeUrl?: string;
};

type Named = { id: string; name: string };

const DESCRIPTION_PREVIEW_CHARS = 200;

const MILESTONE_REASON =
  'You’re receiving this because you reached a milestone and milestone emails are on.';

// A due day as the email says it ("20 November 2026"), read as the calendar day it names.
const APPROVAL_DUE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function createItemEmails<Env, Joined extends string>(bind: ItemEmailBindings<Env, Joined>) {
  const { escape, noun, nouns, product } = bind;
  const { shell, manageNotificationsFooter, profilePath } = bind.shell;
  const accessWords = { noun, escape };

  // A name as the body says it and as the subject does, or `none` in its place.
  const inBody = (name: string | null | undefined, none: string) =>
    name?.trim() ? escape(name.trim()) : none;
  const inSubject = (name: string | null | undefined, none: string) =>
    name?.trim() ? subjectText(name.trim()) : none;

  function preview(text: string | null | undefined): string | null {
    const whole = text?.trim();
    if (!whole) return null;
    return escape(
      whole.length > DESCRIPTION_PREVIEW_CHARS
        ? `${bind.cut(whole, DESCRIPTION_PREVIEW_CHARS)}…`
        : whole,
    );
  }

  // An email its reader can turn off: the reason in the footer, and the List-Unsubscribe link.
  function optOut<Kind extends string>(
    env: Env,
    kind: Kind,
    subject: string,
    section: Omit<EmailSection, 'footer'>,
    reason: string,
  ): ItemEmail<Kind> {
    return {
      kind,
      subject,
      html: shell(env, { ...section, footer: manageNotificationsFooter(env, reason) }),
      unsubscribeUrl: profilePath(env),
    };
  }

  const openItem = (env: Env, id: string) => ({
    ctaText: `Open the ${noun}`,
    ctaHref: bind.itemUrl(env, id),
  });
  const openExplorer = (env: Env) => ({
    ctaText: 'Open your Explorer',
    ctaHref: `${bind.baseUrl(env)}/explorer`,
  });

  function accountDeletedEmail(env: Env): ItemEmail<'AccountDeleted'> {
    return {
      kind: 'AccountDeleted',
      subject: `Your ${product} account has been deleted`,
      html: shell(env, {
        heading: 'Your account has been deleted',
        intro: `This confirms that your ${product} ${nouns} and your liveworkspace account have been permanently removed, as you requested. The account is closed for every liveworkspace app. There’s nothing left for you to do.`,
        outro: `If this wasn’t you, or you change your mind, you’re always welcome back. ${bind.freeToStart} is free and needs no account to start.`,
        ctaText: bind.startText,
        ctaHref: `${bind.baseUrl(env)}/new`,
        footer:
          'This is a one-time confirmation of your account deletion. We won’t send any further email to this address.',
      }),
    };
  }

  /** A new person opened one of the owner's shared items for the first time (profile-and-email-notifications.md). Sent
   * to its OWNER, so its name is their own content coming back to them. A visitor with no known name is "Someone". */
  function itemJoinedEmail(env: Env, item: Named, joinerName: string | null): ItemEmail<Joined> {
    return optOut(
      env,
      bind.joinedKind,
      `${inSubject(joinerName, 'Someone')} opened one of your ${nouns}`,
      {
        heading: `Someone joined your ${noun}`,
        intro: `<strong>${inBody(joinerName, 'Someone')}</strong> just opened <strong>${inBody(item.name, `your ${noun}`)}</strong>, a ${noun} you shared. They can collaborate on it with the access you granted.`,
        outro: `Join notifications are on by default for ${nouns} you share. You can turn them off any time in your notification settings.`,
        ...openItem(env, item.id),
      },
      `You’re receiving this because someone opened a ${noun} you shared.`,
    );
  }

  /** Someone assigned the recipient, a joined teammate, an action (docs/specs/012-collaboration/assigned-actions.md).
   * `item` is null when the assignee cannot open it (§4): the email names no item and its button opens the Explorer
   * instead of a page they would be refused. `due` is its due day (`YYYY-MM-DD`). */
  function actionAssignedEmail(
    env: Env,
    assignerName: string | null,
    item: Named | null,
    actionName: string,
    description: string | null,
    due: string | null = null,
  ): ItemEmail<'ActionAssigned'> {
    const who = inBody(assignerName, 'A teammate');
    const action = escape(actionName.trim());
    const detail = preview(description);
    const dueDay = dueDayWords(due);
    const dueText = dueDay ? `, due <strong>${dueDay}</strong>` : '';
    return optOut(
      env,
      'ActionAssigned',
      `${inSubject(assignerName, 'A teammate')} assigned you an action`,
      {
        heading: 'You have a new action',
        intro: item
          ? `<strong>${who}</strong> assigned you an action on <strong>${inBody(item.name, `a shared ${noun}`)}</strong>: <strong>${action}</strong>${dueText}.`
          : `<strong>${who}</strong> assigned you an action: <strong>${action}</strong>${dueText}. You can’t open its ${noun} yet, so ask them to share it with you.`,
        ...(detail ? { outro: detail } : {}),
        ...(item
          ? openItem(env, item.id)
          : { ctaText: `Open ${product}`, ctaHref: `${bind.baseUrl(env)}/explorer` }),
      },
      'You’re receiving this because a teammate assigned you an action.',
    );
  }

  /** Someone asked the recipient to approve an item (liveworkspace/docs/specs/004-index/approvals.md "The email"): who
   * asked, the item, the day hoped for and their note. Turned off with assigned actions. */
  function approvalRequestedEmail(
    env: Env,
    input: { item: Named; requesterName: string | null; due: string | null; note: string | null },
  ): ItemEmail<'ApprovalRequested'> {
    const due = input.due ? APPROVAL_DUE.format(new Date(`${input.due}T00:00:00Z`)) : null;
    const note = preview(input.note);
    return optOut(
      env,
      'ApprovalRequested',
      `${inSubject(input.requesterName, 'A teammate')} asked you to approve ${inSubject(input.item.name, `a ${noun}`)}`,
      {
        heading: 'Your approval is requested',
        intro: `<strong>${inBody(input.requesterName, 'A teammate')}</strong> asked you to approve <strong>${inBody(input.item.name, `a shared ${noun}`)}</strong>${due ? ` by <strong>${due}</strong>` : ''}. Open it to approve it or request changes.`,
        ...(note ? { outro: note } : {}),
        ctaText: `Review the ${noun}`,
        ctaHref: bind.itemUrl(env, input.item.id),
      },
      'You’re receiving this because a teammate asked you to approve their work.',
    );
  }

  /** A teammate @-mentioned the recipient in a comment (docs/specs/012-collaboration/comment-mentions.md). The author
   * and the item's name come from server state; the quote is the author's own words, cut at a word. `opens` is where
   * the button goes. */
  function mentionedEmailAt(
    env: Env,
    opens: { ctaText: string; ctaHref: string },
    authorName: string | null,
    itemName: string,
    commentText: string,
  ): ItemEmail<'Mentioned'> {
    return optOut(
      env,
      'Mentioned',
      `${inSubject(authorName, 'A teammate')} mentioned you in ${inSubject(itemName, `a ${noun}`)}`,
      {
        heading: 'You were mentioned',
        intro: `<strong>${inBody(authorName, 'A teammate')}</strong> mentioned you in a comment on <strong>${inBody(itemName, `a shared ${noun}`)}</strong>:`,
        outro: `“${escape(mentionQuote(commentText))}”`,
        ...opens,
      },
      'You’re receiving this because a teammate mentioned you in a comment.',
    );
  }

  /** The same, its button opening the item itself. */
  function mentionedEmail(
    env: Env,
    authorName: string | null,
    itemName: string,
    itemId: string,
    commentText: string,
  ): ItemEmail<'Mentioned'> {
    return mentionedEmailAt(env, openItem(env, itemId), authorName, itemName, commentText);
  }

  /** Someone other than the owner commented on their item. Never the comment's text (privacy): just who, which item and
   * a link to open it. `ai` marks one an agent wrote with the commenter's access. */
  function commentNotificationEmail(
    env: Env,
    itemName: string,
    itemId: string,
    commenterName: string | null,
    ai = false,
  ): ItemEmail<'CommentNotification'> {
    return optOut(
      env,
      'CommentNotification',
      `${inSubject(commenterName, 'Someone')} commented on ${inSubject(itemName, `your ${noun}`)}${ai ? ' (Generated by AI)' : ''}`,
      {
        heading: `New comment on your ${noun}`,
        intro: `<strong>${inBody(commenterName, 'Someone')}</strong> left a comment on <strong>${inBody(itemName, `your ${noun}`)}</strong>. ${ai ? 'The comment is marked <strong>Generated by AI</strong>: an AI assistant wrote it with their access. ' : ''}Open the ${noun} to read it and reply.`,
        ...openItem(env, itemId),
      },
      `You’re receiving this because someone commented on a ${noun} you own.`,
    );
  }

  /** A small celebration when an owner reaches a number of items (transactional-email.md #6). */
  function milestoneEmail(env: Env, count: number): ItemEmail<'Milestone'> {
    return optOut(
      env,
      'Milestone',
      `You’ve made ${count} ${nouns} on ${product}`,
      {
        heading: `That’s ${count} ${nouns}`,
        intro: `Nice work, you’ve created <strong>${count}</strong> ${nouns} on ${product}. Thanks for building with us.`,
        outro: 'Here’s to the next one.',
        ...openExplorer(env),
      },
      MILESTONE_REASON,
    );
  }

  /** The first time an owner creates a share link; turned off with the milestones. */
  function firstShareEmail(env: Env): ItemEmail<'FirstShare'> {
    return optOut(
      env,
      'FirstShare',
      `You shared your first ${noun}`,
      {
        heading: `Your first shared ${noun}`,
        preheader: 'Anyone with the link can open it now, and you stay in control.',
        intro: `Nice work, you just shared a ${noun} for the first time. Anyone with the link can open it, and you stay in control:`,
        points: [
          'Hand out a <strong>view-only</strong> or an <strong>editor</strong> link, whichever fits.',
          'Set a link to <strong>expire</strong> after a week, a month, or six months.',
          'Revoke a link any time from the Share dialog, and it stops working instantly.',
        ],
        outro: `Collaboration needs no account, so whoever you share with can jump straight ${bind.jumpStraight}.`,
        ...openExplorer(env),
      },
      MILESTONE_REASON,
    );
  }

  /** Request Access (liveworkspace/docs/specs/004-index/request-access.md "The emails"): someone asked for access to an
   * item the recipient manages. Turned off with the join switch. */
  function accessRequestedEmail(
    env: Env,
    input: { requestId: string; item: Named; requesterName: string | null; note: string | null },
  ): ItemEmail<'AccessRequested'> {
    const parts = accessRequestedParts(
      {
        requesterName: input.requesterName,
        itemTitle: input.item.name,
        note: input.note,
        href: bind.inboxUrl(env, input.requestId),
      },
      accessWords,
    );
    return optOut(env, 'AccessRequested', parts.subject, parts.section, parts.reason);
  }

  /** A manager shared the item with the person who asked: no switch, since they asked for it. */
  function accessGrantedEmail(
    env: Env,
    input: { item: Named; granterName: string | null; level: AccessLevel },
  ): ItemEmail<'AccessGranted'> {
    const parts = accessGrantedParts(
      {
        granterName: input.granterName,
        itemTitle: input.item.name,
        level: input.level,
        href: bind.itemUrl(env, input.item.id),
      },
      accessWords,
    );
    return {
      kind: 'AccessGranted',
      subject: parts.subject,
      html: shell(env, { ...parts.section, footer: parts.reason }),
    };
  }

  return {
    accountDeletedEmail,
    itemJoinedEmail,
    actionAssignedEmail,
    approvalRequestedEmail,
    mentionedEmail,
    mentionedEmailAt,
    commentNotificationEmail,
    milestoneEmail,
    firstShareEmail,
    accessRequestedEmail,
    accessGrantedEmail,
  };
}
