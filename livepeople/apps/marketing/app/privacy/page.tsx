import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { LegalArticle, type LegalPart } from '@/components/LegalArticle';
import { pageMetadata } from '@/site';

export const metadata = pageMetadata({
  title: 'Privacy · livepeople',
  description:
    'Who can see a file you keep about someone, what livepeople never does with it, what you are responsible for, and how to export or delete it.',
  path: '/privacy',
});

const PARTS: readonly LegalPart[] = [
  {
    id: 'who-can-see',
    title: 'Who can see a record',
    body: (
      <>
        <p>
          A person you add in your own space can be opened by you and no one else. If you share the
          file, the people you share it with can read all of it. If it is in a team’s space,
          everyone in that team can. Before you share a file or move it to a team, livepeople says
          how many records will become visible, and to whom.
        </p>
        <p>
          Every link to a person needs signing in and access. There is no public link, a person
          can’t be embedded in another site, and a person can never be posted to the Community.
          Access is checked on our server for every request.
        </p>
      </>
    ),
  },
  {
    id: 'the-person',
    title: 'The person the file is about',
    body: (
      <>
        <p>
          livepeople doesn’t tell someone that you keep a file about them. Adding a person makes no
          link to any account of theirs, even when you pick them from a team: it copies their name,
          and their email where the team shows it, once.
        </p>
        <p>
          Nothing is ever sent to them unless you set it up. The optional catchup summary email
          holds the date, the agreed actions and the parts you marked to share. It never holds how
          the catchup felt, your other notes, performance, themes or reminders.
        </p>
        <p>
          You choose where each person’s actions go. They can go to the Inbox of whoever each is
          for, who sees that action’s own words while they can open the file. They can go to a plan
          board, where anyone who can open the plan can read an action’s words, its date and who it
          is for, but not the person’s name. Or they can stay only in the file.
        </p>
        <p>
          Not being told by livepeople doesn’t take away any right they have. If someone asks to see
          what you hold about them, that request is yours to answer, and an export gives you the
          whole file.
        </p>
      </>
    ),
  },
  {
    id: 'your-part',
    title: 'What you are responsible for',
    body: (
      <>
        <p>
          You decide what to write, so you are responsible for it. Data protection and employment
          law differ from place to place, and your employer may have rules of its own about where
          notes on people can be kept. Check them before you start.
        </p>
        <ul>
          <li>Write what is fair, accurate and useful, as if the person will read it one day.</li>
          <li>
            Think twice about health, beliefs, family and other sensitive matters, and leave them
            out unless you are sure you need them and are allowed to keep them.
          </li>
          <li>Delete what you no longer need, and files on people you no longer support.</li>
          <li>Share a file only with people who have a reason to read all of it.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'what-leaves',
    title: 'What leaves a file',
    body: (
      <>
        <p>
          Search and the Explorer hold a person’s name, how many records there are and when the file
          last changed. A nudge holds their name. A preview of a link is a plain card with no name
          on it. Our usage counts are fixed words, such as that a catchup was added: never a name, a
          note, a mood or a rating. A photo you add is kept in the Image Gallery of the space they
          are in.
        </p>
        <p>
          AI reads what you wrote about a person only when you, or an editor, press a button asking
          it to. It sends what is on that form, their records, or both, to the AI the space uses,
          without adding their name or email. Planning a journey sends only what you typed and their
          job role. Nothing about a person is a source for Ask in any liveworkspace app, and none of
          it is used to train AI models. If you connect an AI tool of your own, what it reads for
          you goes to that tool, under its own terms.
        </p>
      </>
    ),
  },
  {
    id: 'export-and-delete',
    title: 'Exporting and deleting',
    body: (
      <>
        <p>
          You can export a person at any time, as one file with their details, records, reviews,
          reminders and the names of connected files. If you connect Google Drive, a copy is kept in
          your own Drive, and stays there under your control.
        </p>
        <p>
          You can delete a record, or a whole person. A deleted person goes to Trash first and is
          then removed for good. Deleting your account deletes the files you own; a file that
          belongs to a team stays with the team. A copy you exported, a summary you emailed and a
          copy in Google Drive are outside livepeople, so delete those yourself.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <>
      <BreadcrumbJsonLd name="Privacy" path="/privacy" />
      <LegalArticle
        eyebrow="Privacy"
        title="Private notes about someone else"
        lede="A file here is about a real person who isn’t in the room when you write it. This is who can see it, what we do and don’t do with it, and what is up to you."
        policy={{ path: '/privacy', name: 'liveworkspace privacy policy' }}
        parts={PARTS}
      />
    </>
  );
}
