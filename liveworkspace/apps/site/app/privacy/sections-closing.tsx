// The privacy policy's closing sections: security, Google Drive, the extension, rights and contact (page.tsx).
import type { LegalSection } from '@/components/LegalPage';
import { SECURITY_ADVISORY_URL } from '@liveworkspace/sites/security';
import { CONTACT_URL } from '@/lib/legal';

export const CLOSING_SECTIONS: LegalSection[] = [
  {
    id: 'security',
    title: 'Security',
    body: (
      <p>
        Every request for your work is checked for who is asking and what they may open. What is
        public (a published site, a Community post) is open to anyone. If you find a security
        vulnerability, please report it to us privately through{' '}
        <a href={SECURITY_ADVISORY_URL}>GitHub&rsquo;s private advisory form</a>, not the contact
        form or a public issue.
      </p>
    ),
  },
  {
    id: 'google-drive',
    title: 'Google Drive',
    body: (
      <>
        <p>
          Google Drive sync belongs to a space: your own, or a team. It is part of Pro. If you run a
          space and connect your Google Drive for it, liveworkspace asks Google for access to{' '}
          <strong>only the files it creates, or that you open with it</strong> (the{' '}
          <code>drive.file</code> scope), and to appear in Drive&rsquo;s Open with menu (
          <code>drive.install</code>). It cannot see any other file in your Drive.
        </p>
        <ul>
          <li>
            Our Drive service keeps a copy of everything in that space, from every app, in those
            files, except what is archived, in the Trash or kept in Offline Mode. That includes what
            other people in the space make, so everyone in it can see that the sync is on and whose
            Google Drive it copies to. It runs on our servers, so it keeps up whether or not you
            have a tab open.
          </li>
          <li>
            The sync stops when you leave the space, are removed from it or delete your account,
            before your access ends, and we tell the space&rsquo;s other admins. Copies already in
            your Drive stay there, in your keeping.
          </li>
          <li>
            We store an encrypted refresh token, the Google account you connected, your name as the
            one who connected it, the ids and names of the files and folders liveworkspace created
            and how they are arranged, a copy of the Explorer listing it mirrors (names and dates),
            and the state it last wrote to them.
          </li>
          <li>
            We use Google user data only to provide the sync you asked for. We do not use it for
            advertising, sell it or use it to train AI models, and nobody reads it unless you ask us
            to for support, it is needed for security, or the law requires it.
          </li>
          <li>
            Any admin of the space can pause or disconnect the sync. Disconnecting deletes what we
            stored, the token included, and so does leaving the space, apart from the folder&rsquo;s
            name and why the sync stopped, which the space&rsquo;s admins see, and a one-way code
            for the person who left. Those stay until it is connected again. Deleting your account
            also revokes our access at Google; you can do that yourself at any time in your Google
            Account. Your files stay in your Drive.
          </li>
        </ul>
        <p>
          liveworkspace&rsquo;s use and transfer of information received from Google APIs adheres to
          the{' '}
          <a href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
      </>
    ),
  },
  {
    id: 'browser-extension',
    title: 'The browser extension',
    body: (
      <>
        <p>
          The liveworkspace extension for Chrome and other Chromium browsers is optional. It works
          with the account you are signed in to at liveworkspace.app in that browser. It replaces
          the New Tab page with its own (a web search typed there goes to your browser&rsquo;s own
          search engine), and can show your browser&rsquo;s notifications.
        </p>
        <ul>
          <li>
            <strong>Your sign-in.</strong> It asks liveworkspace.app for a short-lived token using
            your browser&rsquo;s sign-in, and keeps it only in the browser&rsquo;s memory for the
            session, never on disk. It reads your name and email to greet you and show your teams.
          </li>
          <li>
            <strong>On your device.</strong> Your extension settings are kept in your
            browser&rsquo;s storage, which your browser may sync between your own devices. To open
            quickly, it keeps your latest lists and item previews on your device. Removing the
            extension deletes them all. When you sign out on our website or in an app, it deletes
            the lists and previews. Versions that are told of the sign-out delete both at once (if
            one can&rsquo;t be told at that moment, because it is turned off, say, it does so when
            it next starts and can reach us). Earlier versions delete the previews soon after, and
            the lists the next time the extension opens.
          </li>
          <li>
            <strong>Pages you use it on.</strong> It reads the page you are on only when you use it
            there: Capture, clipping a selection, Make a Card, Ask AI or the command bar. What you
            choose (the page&rsquo;s title and address, the part you capture or select, your note)
            is saved to your liveworkspace account, where you chose to put it. Ask AI sends the
            page&rsquo;s text to answer your question, as described under{' '}
            <a href="#ai-features">AI features</a>.
          </li>
          <li>
            <strong>Live Links.</strong> Off until you turn it on, and your browser asks you first.
            While it is on, it looks on the pages you visit for links to liveworkspace items, and
            asks liveworkspace only about those items, so it can show their names and who is in
            them. It does not send the pages or your browsing history.
          </li>
          <li>
            <strong>Nothing else.</strong> The extension has no analytics and no ads, and sells or
            shares nothing. Its use of data follows the Chrome Web Store User Data Policy, including
            the Limited Use requirements.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'why-we-use-your-data',
    title: 'Why we use your data',
    body: (
      <>
        <p>
          The law (UK GDPR, and the EU GDPR where it applies) asks us to say on what basis we use
          personal data:
        </p>
        <ul>
          <li>
            <strong>To give you the service you asked for</strong>: your account, storing and
            sharing and publishing your work, signing you in, the AI features, calls and Reader
            Insights, the emails and notifications about your account and your work, and a paid
            plan. This is needed to perform our agreement with you (the Terms of Use).
          </li>
          <li>
            <strong>To keep the service secure and working well</strong>: session records, abuse
            checks and rate limits, reports, feedback, logs, the anonymous product events, the
            first-touch channel, onboarding tips, and the invitations and automation emails other
            people send. This is our legitimate interest in running a safe, useful service, weighed
            against yours; you can object at any time (see <a href="#your-rights">Your rights</a>),
            and turn the events and tips off in Settings.
          </li>
          <li>
            <strong>What you turn on yourself</strong>: phone notifications, Google Drive, GitHub, a
            connected tool, an AI key you add to a space, the browser extension&rsquo;s Live Links
            and a Community post with your name on it. This rests on your consent, which you can
            withdraw at any time by turning it off.
          </li>
          <li>
            <strong>Where the law requires it</strong>, such as answering a lawful request.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'your-rights',
    title: 'Your rights',
    body: (
      <>
        <p>You have the right to:</p>
        <ul>
          <li>
            <strong>See your data</strong>: Settings, Your Data, Download Your Data gives you your
            own space as one file, or ask us for a copy of what we hold about you.
          </li>
          <li>
            <strong>Correct it</strong>: change the name others see, and whether your Google picture
            shows, in Settings, Profile, or ask us to correct anything else.
          </li>
          <li>
            <strong>Delete it</strong>: delete documents yourself, or your whole account from
            Settings, Profile, Delete Account, or ask us.
          </li>
          <li>
            <strong>Take it with you</strong>: the download is yours to use anywhere, and each
            document can be exported on its own.
          </li>
          <li>
            <strong>Object, or ask us to restrict</strong> how we use it, and{' '}
            <strong>withdraw any consent</strong> you gave, without affecting what was done before.
          </li>
        </ul>
        <p>
          For anything Settings does not do, reach us through our{' '}
          <a href={CONTACT_URL}>contact form</a>. We answer within one month, and may ask you to
          confirm the request from your account&rsquo;s email address first. If you are unhappy with
          how we handle your data, you can complain to the UK Information Commissioner&rsquo;s
          Office at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk</a>, or, in the EU, to
          the data protection authority where you live.
        </p>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: (
      <p>The apps are not directed at children, and we do not knowingly collect data from them.</p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes',
    body: (
      <p>
        We may update this policy from time to time. The date at the top shows the latest version.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        For privacy questions or requests, reach us through our{' '}
        <a href={CONTACT_URL}>contact form</a>.
      </p>
    ),
  },
];
