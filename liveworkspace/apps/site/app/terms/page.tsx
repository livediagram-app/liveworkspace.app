import { lucideGlyph } from '@livediagram/ui';
import {
  lucideDownload,
  lucideGift,
  lucideHandshake,
  lucideScale,
} from '@liveworkspace/icons/lucide';
import type { Metadata } from 'next';
import { LegalPage, type LegalHighlight, type LegalSection } from '@/components/LegalPage';
import { SECURITY_ADVISORY_URL } from '@liveworkspace/sites/security';
import { CONTACT_URL, LEGAL_UPDATED } from '@/lib/legal';
import { proOn } from '@liveworkspace/subscription-ui/flag';

export const metadata: Metadata = {
  title: 'Terms of Use · liveworkspace',
  description:
    'The terms for liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livemanage): what you agree to, and what the free service promises.',
  alternates: { canonical: '/terms' },
  openGraph: {
    title: 'Terms of Use · liveworkspace',
    description:
      'The terms for liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livemanage): what you agree to, and what the free service promises.',
    url: '/terms',
    siteName: 'liveworkspace',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Terms of Use · liveworkspace',
    description:
      'The terms for liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, livesites and livemanage): what you agree to, and what the free service promises.',
  },
};

const GiftIcon = lucideGlyph(lucideGift, 20);
const HandshakeIcon = lucideGlyph(lucideHandshake, 20);
const DownloadIcon = lucideGlyph(lucideDownload, 20);
const ScaleIcon = lucideGlyph(lucideScale, 20);

const HIGHLIGHTS: LegalHighlight[] = [
  {
    icon: <GiftIcon />,
    ...(proOn()
      ? {
          title: 'Free to use',
          body: 'Every app is free, with generous limits. Pro, if you choose it, raises them.',
        }
      : {
          title: 'Completely free',
          body: 'Every app, every feature. No paywalls, no subscriptions.',
        }),
  },
  {
    icon: <HandshakeIcon />,
    title: 'Yours to own',
    body: 'You own what you make. We only store and show it for you.',
  },
  {
    icon: <DownloadIcon />,
    title: 'Yours to take',
    body: 'Export your documents, or close your account, any time.',
  },
  {
    icon: <ScaleIcon />,
    title: 'Fair use',
    body: 'Keep it legal, and don’t spoil the apps for anyone else.',
  },
];

// The one set of terms for liveworkspace.app and every app in it (liveworkspace/docs/specs/010-site/site.md
// "Privacy and terms"), built from the apps' own terms, which said the same things app by app. What only one
// app does is in that app's section.
const SECTIONS: LegalSection[] = [
  {
    id: 'your-account',
    title: 'Your account',
    body: (
      <>
        <p>
          You can use every app without an account. If you create one, it signs you in to all of
          them. You are responsible for what happens under your account and for keeping access to
          your email address secure, since that is how you sign in. Closing your liveworkspace
          account from any app that uses it closes it for all of them. A space other people are in
          carries on without you.
        </p>
      </>
    ),
  },
  {
    id: 'your-content',
    title: 'Your content',
    body: (
      <>
        <p>
          You own what you make. We do not claim ownership of it. You grant us the limited
          permission we need to store, process and display it so we can provide the Service to you
          and to the people you share it with. You are responsible for your content, and for having
          the right to use anything you add to it.
        </p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Sharing',
    body: (
      <>
        <p>
          When you create a share link, anyone with it can open the document, unless you require
          signing in; an editor link lets them change it. You decide who gets a link, you can
          protect it with a password or an expiry, and you can revoke it at any time. Treat share
          links like keys. Anyone you add to a space, your own included, can open and change
          everything in it until they are removed. Nobody owns a space: its admins run it, and can
          remove anyone from it, the person it was made for included. If your own space is still
          called My Work, it stays yours, and nobody can remove you from it, until your account
          changes over.
        </p>
        <p>
          An admin can delete a space for everyone in it. Files in it go back to whoever made them.
          Someone deleting their own space chooses whether the files they made there move to another
          space or are deleted for good, which can&rsquo;t be undone. Everyone always has at least
          one space, so you can&rsquo;t delete or leave your last.
        </p>
      </>
    ),
  },
  {
    id: 'sharing-to-the-community',
    title: 'Sharing to the Community',
    body: (
      <>
        <p>Each app&rsquo;s Community is a public gallery. When you share a document to it:</p>
        <ul>
          <li>
            <strong>It becomes public.</strong> Anyone, with or without an account, can find it,
            view it and make their own copy. Copies are theirs, and stay theirs if you later remove
            your post.
          </li>
          <li>
            <strong>It stays live.</strong> The Community shows the document&rsquo;s latest saved
            version, so later changes are public too, along with its document and tab names.
          </li>
          <li>
            <strong>You choose how you are credited.</strong> Posts are anonymous unless you turn
            that off.
          </li>
          <li>
            <strong>You give us permission to show it publicly</strong> in the Community and in
            places that point to it, for as long as it is shared. Sharing it doesn&rsquo;t change
            who owns it, and you can remove it at any time, unless it has been hidden after reports.
          </li>
          <li>
            <strong>Only share what is yours to share.</strong> It must not contain anyone&rsquo;s
            personal information without their permission, and beyond the rules below, it must not
            be spam, advertising, or offensive, hateful, sexual or violent.
          </li>
        </ul>
        <p>
          Anyone can report a post. A post several people report is hidden automatically and for
          good; nobody reviews posts by hand. We may still take down a post where the law requires
          it. If you believe a post infringes your rights, report it or contact us.
        </p>
      </>
    ),
  },
  {
    id: 'api-access',
    title: 'API access',
    body: (
      <>
        <p>
          You can create API tokens on liveworkspace.app to use the apps programmatically, from the
          command line, a script or an AI tool. A token acts as your account in every app&rsquo;s
          API and in our MCP server, which reaches every app but livehuddle; a read-only token can
          only read. Keep it secret and revoke any that might have been exposed. You are responsible
          for what is done with your tokens. We may apply rate limits to keep the Service healthy.
          If you connect a third-party or AI tool, you authorise it to act for you with that access,
          until you revoke its token, and what it does is done by you. The tool&rsquo;s own terms
          and privacy policy govern what it does with what it reads.
        </p>
        <p>
          If you add a connection to an item you can edit, you choose where the messages its
          automation rules post are sent, and the service at that address handles them under its own
          terms.
        </p>
      </>
    ),
  },
  {
    id: 'ai-features',
    title: 'AI features',
    body: (
      <>
        <p>
          Some features use AI to answer, summarise, draft or change what you are making, such as a
          diagram, a plan, an article, a site or a 3D model. They run only when someone uses them,
          or when an automation or check that someone set up runs them, and the{' '}
          <a href="/privacy#ai-features">Privacy Policy</a> says what each one sends and to whom.
        </p>
        <ul>
          <li>
            <strong>Check what it writes.</strong> AI output can be wrong, incomplete or similar to
            what it gives others. You are responsible for reviewing it and for how you use it, and
            for having the right to use what you ask it about.
          </li>
          <li>
            <strong>Check before you print.</strong> A 3D model, whoever or whatever made it, and
            its print estimate are guides: sizes, fits, strength, time, filament and cost can differ
            on your printer. You are responsible for checking a model before printing it and for
            what you make and how it is used.
          </li>
          <li>
            <strong>Built-in AI</strong> comes with limits, which depend on your plan and may
            change, and is provided on the same &ldquo;as is&rdquo; basis as the rest of the
            Service.
          </li>
          <li>
            <strong>A space&rsquo;s own key.</strong> If you add an AI provider&rsquo;s key to a
            space, everyone in that space, and anyone who joins later, can use it. The provider
            bills the key&rsquo;s owner for what they use, and its own terms govern the calls on it.
            The space&rsquo;s admins set and remove it.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'the-forum',
    title: 'The Forum',
    body: (
      <p>
        What you post in the Community Forum is public, shown with the name your account shows, and
        the acceptable use rules below apply to it. Each post is checked automatically before it is
        listed, and one that does not pass is not shown to others; one that several people report is
        hidden. You can delete your own posts at any time, and edit them unless they have been
        hidden after reports.
      </p>
    ),
  },
  {
    id: 'communications',
    title: 'Communications',
    body: (
      <>
        <p>
          We send sign-in codes when you ask for them, and, if you have an account, account and
          service emails, notifications about your work and a short onboarding series, and, if you
          turn them on, phone notifications. You can turn off the notifications and onboarding
          emails, and each kind of phone notification, in Settings. We do not send advertising.
        </p>
      </>
    ),
  },
  {
    id: 'calls',
    title: 'Calls, cameras and screen sharing',
    body: (
      <>
        <p>
          In livehuddle, what you say, show on camera or share from your screen reaches the people
          who can hear you, live. We do not record it. It is your content like anything else you
          add, so the rules below apply to it, and only share a screen or a camera picture you have
          the right to show. To keep the free service affordable, calls may sometimes be limited to
          audio, or paused, while everything else in a Space carries on.
          {proOn() && (
            <>
              {' '}
              Each plan also includes a number of call minutes a month, and calls stop when they are
              used.
            </>
          )}
        </p>
      </>
    ),
  },
  {
    id: 'published-sites',
    title: 'Published sites',
    body: (
      <>
        <p>
          In livesites, a site you publish is public web content: anyone can visit it at its
          address, and search engines can index it. Publishing needs an account, so there is always
          an account behind a published site. You are responsible for what your site says and shows,
          as for anything else you make, and the acceptable use rules below apply to it. A form on a
          free address may not ask visitors for passwords or card details, and a free address may
          not be made to look like another company&rsquo;s.
        </p>
        <p>
          <strong>What you show from elsewhere.</strong> Cards, sheets, articles and anything else
          you connect from our other apps become public when you publish, and a live file you embed
          can be seen by everyone who visits, so use only what you are allowed to make public. Embed
          only a video or website you may show, and follow its provider&rsquo;s terms. It is its
          provider&rsquo;s, not ours, and may change or stop working.
        </p>
        <p>
          <strong>Changes set for a date.</strong> A notice or a change you set for a date goes live
          and comes down by itself, and what it says is yours as the rest of the site is. A publish
          can fail or run late, so check the site when the date matters.
        </p>
        <p>
          <strong>Your visitors.</strong> You are responsible for what your site asks visitors for
          and what you do with their answers, and for telling them about it, and about the cookies
          of anything you embed, where the law asks you to. The{' '}
          <a href="/privacy#livesites-visitors">Privacy Policy</a> says what we handle for you and
          for ourselves.
        </p>
        <p>
          <strong>Addresses.</strong> If you connect a domain, it must be one you have the right to
          use. It stays yours, and so does looking after it. A domain that has not connected after 7
          days is released. When you unpublish a site or move it to the Trash it goes offline, and
          its free address is kept for it for 30 days, then may be used by someone else. Its
          published versions are deleted after those 30 days; the site itself stays yours to edit
          and publish again.
        </p>
        <p>
          <strong>Reports and takedowns.</strong> Anyone can report a published site, at{' '}
          <code>/.well-known/report</code> on its address. A site on a free address reported from
          three networks within a day, at least once for phishing, fraud or malware, is put on hold:
          nobody can visit it until we look at it. We may take down a site that breaks these terms:
          it stops being served at every address, a domain you connected is disconnected from it,
          and it cannot be published again unless we restore it. After that you can connect the
          domain again. We email the site&rsquo;s owner about a hold, a takedown and the outcome.
          You can still open and edit it, and you can ask us to review a hold or a takedown through
          our <a href={CONTACT_URL}>contact form</a>.
        </p>
      </>
    ),
  },
  {
    id: 'records-about-people',
    title: 'Records about people',
    body: (
      <>
        <p>
          livemanage is for notes about people you manage or support. You decide what to write, who
          can open it and how long to keep it, so you are responsible for having a good reason to
          keep each record, for its being fair and accurate, and for following the employment and
          data protection law that applies where you are. That can include telling the person that
          you keep notes, showing them what you hold when they ask, and deleting it when it is no
          longer needed.
        </p>
        <p>
          Do not use livemanage to watch people in secret, to discriminate against or harass anyone,
          or to keep records about someone you have no working or supporting relationship with.
        </p>
      </>
    ),
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable use',
    body: (
      <>
        <p>Do not use the Service to:</p>
        <ul>
          <li>break the law or infringe someone else&rsquo;s rights;</li>
          <li>store or share malicious, harmful or illegal content;</li>
          <li>disrupt the Service or gain unauthorised access to it or its infrastructure;</li>
          <li>get around its limits or rate limits, including the limits on built-in AI;</li>
          <li>abuse it in a way that degrades it for other people.</li>
        </ul>
        <p>
          Good-faith security research that you report to us privately, through{' '}
          <a href={SECURITY_ADVISORY_URL}>GitHub&rsquo;s private advisory form</a>, is authorised
          and does not breach these rules.
        </p>
      </>
    ),
  },
  {
    id: 'availability-and-changes',
    title: 'Availability and changes',
    body: (
      <>
        <p>
          {proOn()
            ? 'The Service is free to use, with generous limits; paid plans raise some of them. '
            : 'The Service is free to use, with no feature behind a paywall. '}
          We work to keep it running, but provide it &ldquo;as is&rdquo; and &ldquo;as
          available&rdquo;, without warranties of any kind. We may change, suspend or discontinue
          any part of it, and we may update these terms; if we make significant changes, we will
          update the date at the top.
        </p>
      </>
    ),
  },
  ...(proOn()
    ? [
        {
          id: 'paid-plans',
          title: 'Paid plans',
          body: (
            <ul>
              <li>
                <strong>What you buy.</strong> Pro is a monthly subscription for one space, your own
                or any other, at the price on our <a href="/pricing">pricing page</a>, which
                includes tax. It is charged for each member of the space, you included, with no
                minimum, so a space with only you in it pays for one; adding or removing members
                changes the next bill in proportion. An organisation can pay for several of its
                spaces at once, and pays once for each person in them. There is no free trial.
              </li>
              <li>
                <strong>Who sells it.</strong> Stripe sells it to you as the merchant of record, so
                Stripe takes the payment, handles the tax and sends your receipts and invoices, and
                Stripe&rsquo;s own terms for the purchase apply alongside these.
              </li>
              <li>
                <strong>Renewing and cancelling.</strong> A subscription renews each month until you
                cancel it, in Manage Billing. Any other admin of the space or organisation can
                cancel it too, or pay with their own card instead of yours. Cancelling keeps Pro
                until the end of the month you paid for, and you can resume before then. If a
                renewal payment fails, Pro carries on for 7 days (or to the end of the month already
                paid for, if later) while you update your card; then the subscription ends.
              </li>
              <li>
                <strong>If you leave a space you pay for,</strong> are removed from it or close your
                account, your card is not charged for it again. Pro stays on for the space to the
                end of the month you paid for. Another admin can keep Pro by adding their own card,
                which is first charged when that month ends. The same applies to an organisation
                when you stop being one of its admins. Staying in the space without being an admin
                does not stop your subscription: cancel it in Manage Billing.
              </li>
              <li>
                <strong>If you delete what you pay for.</strong> Deleting a space or an
                organisation, or closing your account when nobody else is in the space, ends its
                subscription straight away.
              </li>
              <li>
                <strong>Refunds.</strong> Nothing is refunded by itself when you cancel, leave or
                delete a space. To ask for a refund, use our <a href={CONTACT_URL}>contact form</a>.
                This takes away no right to a refund the law gives you.
              </li>
              <li>
                <strong>When Pro ends</strong> the space moves to Free. Nothing you made is deleted,
                but you cannot add more than Free allows (people included: everyone already in the
                space stays), syncing to Google Drive pauses, a diagram kept in GitHub unlocks and
                stays as it is, a site&rsquo;s own domain stays, and earlier versions older than
                Free keeps are removed.
              </li>
            </ul>
          ),
        },
      ]
    : []),
  {
    id: 'limitation-of-liability',
    title: 'Limitation of liability',
    body: (
      <>
        <p>
          To the fullest extent allowed by law, we are not liable for any indirect, incidental or
          consequential damages, or for any loss of data or profits, arising from your use of the
          Service. You can export your documents at any time, or, with an account, download your own
          space as one file.
        </p>
      </>
    ),
  },
  {
    id: 'termination',
    title: 'Termination',
    body: (
      <>
        <p>
          You can stop using the Service at any time. We may suspend or end access where these terms
          are breached.
        </p>
      </>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <>
        <p>
          Questions about these terms? Reach us through our <a href={CONTACT_URL}>contact form</a>.
        </p>
      </>
    ),
  },

  {
    id: 'the-software',
    title: 'The software',
    body: (
      <p>
        The apps&rsquo; source code (livediagram, liveplanner, livedocuments, livedesign,
        livehuddle, liveknowledge, livesites and livemanage) is public and MIT-licensed, and that
        licence governs the code itself. These terms cover your use of the hosted apps on their .app
        addresses and liveworkspace.app.
      </p>
    ),
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Terms of Use"
      path="/terms"
      updated={LEGAL_UPDATED}
      highlights={HIGHLIGHTS}
      sections={SECTIONS}
      intro={
        <p>
          These terms cover your use of <strong>liveworkspace.app</strong>, including your
          liveworkspace account, and the hosted apps <strong>livediagram.app</strong>,{' '}
          <strong>liveplanner.app</strong>, <strong>livedocuments.app</strong>,{' '}
          <strong>livedesign.app</strong>, <strong>livehuddle.app</strong>,{' '}
          <strong>liveknowledge.app</strong>, <strong>livesites.app</strong> and{' '}
          <strong>livemanage.app</strong> (together, the &ldquo;Service&rdquo;), operated by the
          liveworkspace team (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By using the Service you agree to
          them. If you do not agree, please do not use it. They are the same for every app, and work
          alongside our <a href="/privacy">Privacy Policy</a>, which explains what the Service does
          with your data.
        </p>
      }
    />
  );
}
