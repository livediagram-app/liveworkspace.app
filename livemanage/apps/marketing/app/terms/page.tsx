import { BreadcrumbJsonLd } from '@/components/BreadcrumbJsonLd';
import { LegalArticle, type LegalPart } from '@/components/LegalArticle';
import { pageMetadata } from '@/site';

export const metadata = pageMetadata({
  title: 'Terms · livemanage',
  description:
    'What you agree to when you keep private records about other people in livemanage: your responsibilities, sharing, reviews, export and deletion.',
  path: '/terms',
});

const PARTS: readonly LegalPart[] = [
  {
    id: 'your-records',
    title: 'You are responsible for your records',
    body: (
      <>
        <p>
          You choose who to keep a file on and what goes in it. You are responsible for having a
          proper reason to keep it, and for following the law where you and that person are,
          including data protection, employment and equality law, and your employer’s own policies.
        </p>
        <p>
          If someone uses a right the law gives them, such as asking to see, correct or delete what
          you hold about them, it is for you to answer. livemanage gives you export, editing and
          deletion to do it with.
        </p>
      </>
    ),
  },
  {
    id: 'not-told',
    title: 'livemanage doesn’t tell the person',
    body: (
      <p>
        We don’t tell someone that a file about them exists, and we don’t ask them for permission on
        your behalf. If the law or your employer says they must be told, telling them is up to you.
      </p>
    ),
  },
  {
    id: 'not-for',
    title: 'What it must not be used for',
    body: (
      <ul>
        <li>Watching, harassing, threatening or discriminating against anyone.</li>
        <li>Recording what you have no right to know, or have promised not to keep.</li>
        <li>Keeping files on people you have no working or supporting relationship with.</li>
      </ul>
    ),
  },
  {
    id: 'sharing',
    title: 'Sharing a file',
    body: (
      <p>
        Sharing a person, or moving them to a team, lets those people read every record in the file.
        livemanage says so first. You are responsible for who you choose, and for what you mark to
        share in a summary email. People you share with are bound by these terms as well.
      </p>
    ),
  },
  {
    id: 'reviews',
    title: 'Reviews and decisions',
    body: (
      <p>
        livemanage shows you what you wrote. It never rates, ranks or predicts anything about a
        person, and it isn’t an HR system or legal advice. A decision about someone’s job is yours
        to make, by whatever process applies where you work.
      </p>
    ),
  },
  {
    id: 'leaving',
    title: 'Export and deletion',
    body: (
      <p>
        You can export or delete a file at any time, and close your account whenever you like. A
        file in a team’s space belongs to the team and stays with it. If your employer owns the
        notes you make at work, agree with them what happens to those notes before you leave.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <>
      <BreadcrumbJsonLd name="Terms" path="/terms" />
      <LegalArticle
        eyebrow="Terms"
        title="Keeping records about other people"
        lede="What you agree to when you keep a file on someone, in plain words."
        policy={{ path: '/terms', name: 'liveworkspace terms of use' }}
        parts={PARTS}
      />
    </>
  );
}
