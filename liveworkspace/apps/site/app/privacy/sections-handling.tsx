// The privacy policy's sections on cookies, messages, exports, providers and retention (page.tsx).
import type { LegalSection } from '@/components/LegalPage';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { CookieSettingsButton } from '@liveworkspace/ui/consent';

export const HANDLING_SECTIONS: LegalSection[] = [
  {
    id: 'what-we-do-not-do',
    title: 'What we do not do',
    body: (
      <p>
        We do not use tracking pixels, advertising, or third-party analytics. We do not sell your
        data, and we do not build advertising profiles.
      </p>
    ),
  },
  {
    id: 'cookies-and-local-storage',
    title: 'Cookies and local storage',
    body: (
      <>
        <ul>
          <li>
            <strong>Signing in.</strong> If you sign in, liveworkspace.app sets a cookie to keep you
            signed in (your session, above), and each app you use sets its own to keep you signed in
            for up to 30 days, with your name, colour and Google picture (if you have one) for its
            header, or your email address if your account has no name. While you sign in, a few more
            cookies, each lasting 15 minutes or less, carry the sign-in safely between our sites.
            Each app also remembers that you signed out, and each app and liveworkspace.app remember
            whether to open your Explorer, for up to 400 days.
          </li>
          <li>
            <strong>As a guest.</strong> If you use an app without an account, liveworkspace.app
            sets a cookie holding your guest id, and one marking a guest id made in the Explorer,
            for as long as your browser allows.
          </li>
          <li>
            <strong>Connecting GitHub</strong> in liveplanner or livediagram sets a cookie, for 10
            minutes, to finish the connection.
          </li>
          <li>
            <strong>Sending a form on a published site</strong> sets one cookie for up to 10 minutes
            (see <a href="#livesites-published-sites">livesites</a>).
          </li>
          <li>
            <strong>Local storage.</strong> The apps keep your guest id, your preferences (also
            saved to our database so they follow you), your Community key, the passwords you have
            entered for share links (so you aren&rsquo;t asked again) and, only if you accept it in
            the cookie choice, the day you last used the app (for the anonymous count of returning
            visitors) in your browser&rsquo;s local storage, and short-lived sign-in state in its
            session storage. They also keep some of your work in the browser: documents in Offline
            Mode; a copy of each of the last 20 documents you opened in an app, for up to 30 days or
            until you sign out, so they open quickly; changes not saved yet; recent notices; form
            answers you have not sent, for 24 hours; and your chats with liveknowledge&rsquo;s Ask.
            liveplanner keeps a random key for the forms you report and the roadmap ideas you vote
            for. liveworkspace.app keeps your light or dark choice there.
          </li>
          <li>
            <strong>Offline files.</strong> A document in Offline Mode lives in the app&rsquo;s own
            browser storage, which liveworkspace.app can&rsquo;t read. So that your Explorer on
            liveworkspace.app can still list it, the app sends us a short note about each one once
            you change or archive it: its id, its name, when it last changed, whether it is
            archived, and which app and kind of document it is. Never its content. Each app keeps
            one note per browser, for up to 50 documents and 50 archived ones, stored with our index
            on Cloudflare under your guest id or account and the browser it came from. It expires 45
            days after the app last sent it, and visiting the app sends it again, at most once a day
            when nothing has changed, so it lasts while you keep coming back, and lapses by itself
            after you close your account. Deleting or syncing a document takes it out of the note.
          </li>
          <li>
            <strong>Where you came from.</strong> Each app and liveworkspace.app may also keep the
            first-touch cookie described under anonymous product analytics, which holds no id and is
            never shared, only if you accept it.
          </li>
          <li>
            <strong>Your cookie choice.</strong> Each app and liveworkspace.app ask once, in a small
            notice in the bottom corner of the page, before keeping the first-touch cookie or the
            day you last used the app, and remember your answer in a cookie for a year. You can
            change it at any time in{' '}
            <CookieSettingsButton className="cursor-pointer font-medium underline underline-offset-2" />{' '}
            or in each app&rsquo;s Settings &rsaquo; Privacy.
          </li>
        </ul>
        <p>We do not use advertising or tracking cookies.</p>
      </>
    ),
  },
  {
    id: 'emails-we-send',
    title: 'Emails we send',
    body: (
      <>
        <ul>
          <li>
            <strong>Sign-in codes</strong>, from liveworkspace, when you ask for one, and the code
            that confirms you want to delete your account.
          </li>
          <li>
            <strong>Account and service emails</strong>: team invitations from liveworkspace.app
            (with up to three reminders while unanswered), a confirmation when you delete your
            account, a one-time reminder a week before an API token expires, a note to a
            space&rsquo;s admins whenever its AI key is added, replaced or removed, a note when an
            API token is made or a tool or the command line is connected to your account, a note
            when someone asks you for access or gives it to you, a note to a space&rsquo;s other
            admins when its Google Drive sync stops because someone left, notes about whose card
            pays for Pro in a space or organisation (when it stops paying, and when another admin
            can cancel it or has), a link when a download of your data, or of a team&rsquo;s you are
            an admin of, is ready (or a note if it failed), a note if one of your forms is suspended
            after reports, and what visitors send through a contact form on your site, if you chose
            email, and a note while any of it is waiting to be sent.
          </li>
          <li>
            <strong>Notifications about your work</strong>: when someone first opens a document you
            shared, comments on one of yours, fills in one of your forms, answers an invitation to a
            space you are an admin of, asks you to approve something, assigns you an action or
            mentions you. A mention quotes the comment (up to about 280 characters); an assigned
            action includes its name and the start of its description. In liveknowledge, also when a
            page you look after needs a review, disagrees with another or had a change turned down,
            when a page is marked for you to read (with reminders), and a digest of changes to pages
            you watch.
          </li>
          <li>
            <strong>Emails an automation sends</strong>: in apps with Automations, a rule an editor
            sets up can email the people in the item, or an address they type in, with the
            rule&rsquo;s words. An email to a typed-in address carries a link that stops that
            item&rsquo;s automation emails to it for good, and we keep that choice and a daily count
            of what was sent.
          </li>
          <li>
            <strong>A short onboarding series</strong>: a welcome, a few tips in your first two
            weeks, a nudge if you haven&rsquo;t made anything or have been away a while, and the
            occasional milestone.
          </li>
        </ul>
        <p>
          You can turn off every notification, tip and milestone email in each app&rsquo;s Settings,
          or from the link at the bottom of each one. We send no advertising, and share your address
          only with our email provider, Cloudflare, to deliver these. People who use an app without
          an account are emailed only about a team invitation and what follows from it, by an
          automation someone gave their address to, or in reply, if they left an address with
          feedback or a report.
        </p>
      </>
    ),
  },
  {
    id: 'phone-notifications',
    title: 'Phone notifications',
    body: (
      <>
        <p>
          If you have an account and turn on phone notifications, we tell that phone or browser when
          someone mentions you, assigns you an action, replies in a thread you are in, or comments
          on something you own.
        </p>
        <ul>
          <li>
            <strong>What we keep</strong> for each device you turn them on for: the address your
            browser&rsquo;s push service gave it, the two keys that encrypt messages to it, a label
            naming the browser and system (such as &ldquo;Safari on iOS&rdquo;), the app you turned
            them on in, and when one last reached it.
          </li>
          <li>
            <strong>What a notification says</strong>: who did it and the name of the item, the
            app&rsquo;s name and a link, never the words of a comment or an action.
          </li>
          <li>
            <strong>How it travels.</strong> Each one is encrypted for your device and handed to
            your browser&rsquo;s push service (Google, Mozilla, Apple or Microsoft, depending on
            your browser), which delivers it but cannot read it.
          </li>
          <li>
            You can switch each kind off, or remove a device, in Settings. A device the push service
            no longer knows is removed, and all of them go when you delete your account.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'webhooks',
    title: 'Connections',
    body: (
      <>
        <p>
          If you can edit an item and add a connection to it, the item&rsquo;s automation rules can
          post messages through it to the address you choose: any HTTPS address, a Slack channel or
          a Microsoft Teams channel. Each message holds the item&rsquo;s name and link, the
          rule&rsquo;s name, and the words the rule wrote, which can include a short detail such as
          the opening words of a comment. What happens to it there is governed by that
          service&rsquo;s own terms and privacy policy.
        </p>
        <p>
          We keep each connection&rsquo;s name, and its address and signing secret (both encrypted,
          apart from the address&rsquo;s host name), with its last 20 deliveries (the kind of
          message, when, the item&rsquo;s name, who acted, the detail it carried, and the answer
          that came back). Connections in a space only you are in are deleted with your account. In
          a space with other people in it, a connection is paused when the person who added it can
          no longer edit the item, or stops being one of its admins.
        </p>
      </>
    ),
  },
  {
    id: 'downloading-your-data',
    title: 'Downloading your data',
    body: (
      <p>
        If you have an account, you can download your own space, from every app, as one file of up
        to 2 GB and 10,000 items: its documents, a picture of each tab (the first 20 of each
        document), the comments you wrote in them, your profile and the images you uploaded. What is
        in the Trash, in Offline Mode or in a walkthrough is not in it. The admins of a space other
        people are in can do the same for what is in that space (nobody else can for your own space
        while it is still called My Work). The file is built on our servers and kept in Cloudflare
        object storage until its link lapses, 3 days after it is ready, when it is deleted. The link
        only works while you are signed in as the account it was made for.
      </p>
    ),
  },
  ...(proOn()
    ? [
        {
          id: 'paying-for-pro',
          title: 'Paying for Pro',
          body: (
            <p>
              If you buy Pro, <strong>Stripe</strong> sells it to you as the merchant of record: it
              takes your card and billing details on its own pages, works out and collects the tax,
              and sends your receipts and invoices, under its own privacy policy. We never see your
              card. We give Stripe your account id, your email address (the first time you buy), the
              id and name of the space or organisation it is for, how many members it pays for, and
              the currency, chosen from the country your connection comes from. From Stripe we keep
              its customer and subscription ids, the plan, its state, the number of members, the
              currency, the amount and the billing dates. We keep which account&rsquo;s card pays,
              and since when: a space&rsquo;s other admins see that person&rsquo;s name, what it
              costs and when it renews, never their card, address or invoices. If they leave, we
              keep their Stripe customer id with the subscription they paid for, for refunds and our
              legal records, and show it to nobody. When a member of a space asks its admins for
              Pro, we keep who asked, their name, the limit that prompted it and their note, for 30
              days.
            </p>
          ),
        },
      ]
    : []),
  {
    id: 'service-providers',
    title: 'Service providers',
    body: (
      <>
        <ul>
          <li>
            <strong>Cloudflare</strong>: hosting, databases, image and file storage, Turnstile (the
            check that you are a person) on the sign-in pages and when a form on a published site is
            sent, delivering every email we send, sign-in codes included, receiving email sent to a
            liveplanner board, built-in AI (Workers AI), connecting a site&rsquo;s own domain and
            relaying livehuddle&rsquo;s calls.
          </li>
          <li>
            <strong>Google</strong>: sign-in with Google, if you choose it, showing your Google
            picture, if you have one, and Google Drive, if you or another admin connects it for a
            space you are in.
          </li>
          <li>
            <strong>Anthropic or OpenAI</strong>: only if a space you are in, or a knowledgebase,
            has a key with that provider, and only for the model calls that run on it (see{' '}
            <a href="#ai-features">AI features</a>).
          </li>
          {proOn() && (
            <li>
              <strong>Stripe</strong>: selling a paid plan, as the merchant of record, on its own
              pages (see <a href="#paying-for-pro">Paying for Pro</a>).
            </li>
          )}
          <li>
            <strong>GitHub</strong>: sign-in with GitHub, if you choose it, and, only if you connect
            them, a liveplanner plan&rsquo;s pull requests (see{' '}
            <a href="#liveplanner-connections">liveplanner</a>) and livediagram diagrams kept in a
            repository (see <a href="#livediagram-github">livediagram</a>).
          </li>
          <li>
            <strong>Your browser&rsquo;s push service</strong> (Google, Mozilla, Apple or
            Microsoft): delivering phone notifications, encrypted, if you turn them on.
          </li>
          <li>
            <strong>Openverse</strong>: image search, straight from your browser (see{' '}
            <a href="#image-search">Image search</a>).
          </li>
          <li>
            <strong>Hugging Face and jsDelivr</strong>: the model livediagram uses to read sticky
            notes on your own device, and the program that runs it, only when you use that (see{' '}
            <a href="#livediagram-sticky-notes">livediagram</a>).
          </li>
        </ul>
        <p>
          The editors, and liveknowledge&rsquo;s published knowledgebases, load fonts from{' '}
          <strong>Google Fonts</strong>, which sees the viewer&rsquo;s IP address, and an embedded
          video, link card or website loads from its provider, which sees the viewer&rsquo;s IP
          address. Link previews are fetched by our server. A connection&rsquo;s messages go where
          you point it. The command line checks the public npm registry for a newer version of
          itself. An app that uses anyone else says so in its section below.
        </p>
      </>
    ),
  },
  {
    id: 'where-your-data-is-kept',
    title: 'Where your data is kept',
    body: (
      <p>
        Everything the apps store is kept on Cloudflare&rsquo;s network. We have not tied it to one
        region, so Cloudflare may store and process it in any of the countries it runs in, including
        outside the UK and the European Economic Area (EEA), such as the United States. Google,
        Stripe, GitHub, Anthropic and OpenAI, when they take part as described above, may process it
        in the United States too, and so may the other services named here that your browser
        contacts itself. Where personal data goes outside the UK or the EEA, we rely on the
        safeguards in each provider&rsquo;s data processing terms, such as the UK International Data
        Transfer Addendum and the EU Standard Contractual Clauses.
      </p>
    ),
  },
  {
    id: 'sharing-and-visibility',
    title: 'Sharing and visibility',
    body: (
      <p>
        Anything in a document you share is visible to people with the link. You can protect a link
        with a password or an expiry, or open it only to people who sign in or to email addresses at
        domains you choose, and revoking a link stops further access through it.
      </p>
    ),
  },
  {
    id: 'keeping-and-deleting-your-data',
    title: 'Keeping and deleting your data',
    body: (
      <>
        <p>
          You can delete any document in your own space, or in a team you are in, at any time. It
          waits in the Trash for 7 days on Free or 30 on Pro so you can restore it, and is then
          removed for good, with its content, comments, earlier versions, share links, walkthroughs
          and form responses. A document left empty and untouched for 30 days moves to the Trash on
          its own.
        </p>
        <p>
          When a space is deleted, each file in it goes back to whoever made it, in their own space,
          and the people who were in the deleted space can no longer open it, unless it is shared
          with them by a link. If you delete your own space, you choose: the files you made there
          move to another of your spaces, or are deleted for good straight away, without waiting in
          the Trash. Files other people made are never deleted by that. To count them exactly, we
          keep a list of which files you were told of until the deletion is done, or for 7 days if
          you don&rsquo;t go ahead.
        </p>
        <p>
          You can delete your account yourself from <strong>Settings</strong>, then{' '}
          <strong>Profile</strong>, then <strong>Delete Account</strong>, in any app, with a code we
          email you to confirm it. Your liveworkspace account closes, for every app at once: every
          document in a space only you are in, in every app (the Trash included), its folders and
          images, your preferences, your account details and Google picture address, sessions, the
          Google and GitHub accounts you sign in with, API tokens, sign-in records, phone
          notification devices, any AI key you added to a space, your Forum posts and the
          connections in a space only you are in are deleted, starting straight away (a
          document&rsquo;s app confirms it has gone, and is asked again until it does). Before any
          of that, every Google Drive sync you connected stops; if we can&rsquo;t confirm that,
          nothing is deleted and we ask you to try again. We also remove our access at Google and
          delete any download of your data at the same time; if either fails, the access ends when
          you remove it in your Google account, and a download is deleted by itself after 3 days. A
          space only you are in goes. You leave every other space, and one you were the only admin
          of passes to its longest-standing member. What is in a space with other people in it stays
          with them, what you made there included. A picture in its gallery that only you could see
          goes once no document shows it. All of this goes for the space made for you too, whether
          or not it is still called My Work.
        </p>
        <p>
          Other things are kept only as long as they are useful: anonymous product events for 60
          days, changes made by connected AI tools for 30 days, so they can be undone, Timeline
          entries for 30 days, most Inbox updates for 14 (an automation&rsquo;s messages stay with
          the item), Forum reports and reports about a published site for 90 and a space&rsquo;s log
          for 365. A guest&rsquo;s documents have no account to delete: remove them in the Explorer,
          or ask us. A guest id that no app has been handed for 400 days can&rsquo;t be used again,
          so its preferences, display name and colour are then deleted, and so is every document in
          its space, the Trash included, as a closed account&rsquo;s are.
        </p>
        <p>
          Our databases are run by Cloudflare, which keeps rolling backups of them so they can be
          restored after a fault. Something deleted can remain in those backups until they roll
          over, for up to 30 days, and is not restored from them into the apps except to recover
          from a fault.
        </p>
      </>
    ),
  },
];
