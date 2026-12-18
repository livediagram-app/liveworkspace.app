import { lucideGlyph } from '@livediagram/ui';
import {
  lucideChartLine,
  lucideEyeOff,
  lucideHandshake,
  lucideTrash2,
} from '@liveworkspace/icons/lucide';
import type { Metadata } from 'next';
import { LegalPage, type LegalHighlight, type LegalSection } from '@/components/LegalPage';
import { SECURITY_ADVISORY_URL } from '@liveworkspace/sites/security';
import { CONTACT_URL, LEGAL_UPDATED } from '@/lib/legal';
import { APP_SECTIONS } from './app-sections';
import { proOn } from '@liveworkspace/subscription-ui/flag';

export const metadata: Metadata = {
  title: 'Privacy Policy · liveworkspace',
  description:
    'What liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle and liveknowledge) do, and do not do, with your data.',
  alternates: { canonical: '/privacy' },
  openGraph: {
    title: 'Privacy Policy · liveworkspace',
    description:
      'What liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle and liveknowledge) do, and do not do, with your data.',
    url: '/privacy',
    siteName: 'liveworkspace',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Privacy Policy · liveworkspace',
    description:
      'What liveworkspace and its apps (livediagram, liveplanner, livedocuments, livedesign, livehuddle and liveknowledge) do, and do not do, with your data.',
  },
};

const HandshakeIcon = lucideGlyph(lucideHandshake, 20);
const EyeOffIcon = lucideGlyph(lucideEyeOff, 20);
const ChartLineIcon = lucideGlyph(lucideChartLine, 20);
const Trash2Icon = lucideGlyph(lucideTrash2, 20);

const HIGHLIGHTS: LegalHighlight[] = [
  {
    icon: <HandshakeIcon />,
    title: 'Never sold',
    body: 'Your data is never sold, and never used to train AI models.',
  },
  {
    icon: <EyeOffIcon />,
    title: 'No ads or trackers',
    body: 'No advertising, no tracking pixels, no third-party analytics.',
  },
  {
    icon: <ChartLineIcon />,
    title: 'Open numbers',
    body: 'The few anonymous totals we count are public, for anyone to see.',
  },
  {
    icon: <Trash2Icon />,
    title: 'Gone when you say',
    body: 'Delete a document or your whole account yourself, any time.',
  },
];

// The one privacy policy for liveworkspace.app and every app in it (liveworkspace/docs/specs/010-site/site.md
// "Privacy and terms"). Built from the apps' own policies, which said the same things app by app.
// What every app does is said once; what only one app does is in that app's section.
const SECTIONS: LegalSection[] = [
  {
    id: 'your-liveworkspace-account',
    title: 'Your liveworkspace account',
    body: (
      <>
        <p>
          One account signs you in to every app. It lives at liveworkspace.app, and you only need
          one if you want to: every app works without signing in.
        </p>
        <ul>
          <li>
            <strong>What it holds.</strong> Your email address, your first and last name, and the
            time zone your browser reports, so dates and reminders show in your time. You confirm
            the address with a 6-digit code we email you, or by continuing with Google, in which
            case we take your name and email from Google (Google&rsquo;s basic profile and email
            permissions only) and keep the record Google returns for that sign-in. We never ask for
            a password.
          </li>
          <li>
            <strong>Your sessions.</strong> Signing in starts a session that lasts 7 days and is
            renewed while you use it. With each one we keep the network (IP) address and the browser
            you signed in from, to keep your account secure. When you approve a connected tool or
            the command line with a code, we show roughly where the request came from (the city and
            country Cloudflare reports, never the address) until the code expires.
          </li>
          <li>
            <strong>Your Google picture, if you sign in with Google.</strong> We keep the address of
            the profile picture Google gives us at sign-in (never the image itself), and update it
            at your next Google sign-in. Your avatar shows it to you, and to other signed-in people
            you work with, in every app; guests and people signed out never receive it. Turn off{' '}
            <strong>Show My Google Picture</strong> in Settings, Profile, and everyone else sees
            your initials instead. Each browser loads the picture straight from Google, without
            saying which page it is on.
          </li>
          <li>
            <strong>Signing in to an app.</strong> When an app sends you to liveworkspace.app to
            sign in, we give that app short-lived tokens naming your account, your email, your name
            and picture, and the teams you are in, and keep a record of which apps you have signed
            in to, and when you first did, so you aren&rsquo;t asked again.
          </li>
          <li>
            <strong>Your teams.</strong> Each team&rsquo;s name, and for each member their account,
            email address and role. If you invite someone, we store the address you typed and email
            them the invitation, with up to three reminders (after a day, a week and three weeks)
            while nobody has answered it, each with a link to decline it. It waits on
            liveworkspace.app until they accept or decline it, or until 28 days pass unanswered,
            when it expires and they are not emailed again. The token an app gets when you sign in
            also lists the teams you are in, which is how we decide who may open a team&rsquo;s
            work. The apps keep no copy of your teams. If a team belongs to an organisation, the
            organisation&rsquo;s admins, its email domains and requests to join it are kept too.
          </li>
          <li>
            <strong>API tokens, if you create them.</strong> We store a one-way hash of each token
            (never the token itself), its name, whether it is read-only, and when it was last used.
            A token works in every app, expires after six months and is deleted with your account.
            An app that a token is used with keeps a note of that token (never the secret) and of
            anything paired through it, such as a workbench.
          </li>
          <li>
            <strong>Your onboarding emails.</strong> Which of the onboarding emails we have sent
            you, which milestone emails each app has sent you, and when you last saved something in
            any app, which is how we know whether to nudge you.
          </li>
          <li>
            <strong>Keeping abuse out.</strong> The sign-in pages use Cloudflare Turnstile to check
            you are a person, and we count code requests per network address and per email address
            for a minute at a time, and per email address for a day (against a one-way hash of the
            address), so nobody can flood an inbox. Codes expire after 10 minutes and are stored
            only as a hash.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'what-the-apps-store',
    title: 'What the apps store',
    body: (
      <ul>
        <li>
          <strong>Your documents.</strong> What you make is saved so it is there when you come back,
          and so the people you share it with can see it. Each document is stored on its own on
          Cloudflare, with its comments beside what they are about. While people work on one
          together, each comment, answer, idea and vote that passes through the live session is also
          noted in that document&rsquo;s own storage, so none is lost or counted twice, and is
          removed with it. A document you make in <strong>Offline Mode</strong>, which every app
          has, stays in your browser and never reaches our servers, unless you use an AI feature on
          it or add a web link to it (our server fetches the link&rsquo;s preview). A guest&rsquo;s
          new documents start Offline; someone signed in starts on our servers. Either can move a
          document between the two. A document on our servers also keeps a few earlier versions of
          itself, for its Snapshots and Version History: on Free the latest 5 snapshots, each for 7
          days, and on Pro the latest 50 with no age limit, plus up to 5 kept by automation rules;
          livedocuments&rsquo; automatic versions are kept 7 days on Free and with no age limit on
          Pro. They are deleted with the document.
        </li>
        <li>
          <strong>Your Explorer.</strong> liveworkspace.app keeps one list of what you make in every
          app, so the Explorer in each app can show all of it: each document&rsquo;s title, app,
          owner, team, folder, favourite and Trash state, its share links, when you last opened it,
          and a small summary for its card (such as how many elements it has). For the Timeline it
          keeps what happened to each document (created, renamed, shared, commented on) and who did
          it, for 30 days, and for the Inbox it keeps, for each comment thread and action, who is in
          it, whether it is resolved or done, and the name of its latest author with the start of
          the latest comment (up to 500 characters); other Inbox updates are kept 14 days. A
          team&rsquo;s admins see a log of what was done to the team&rsquo;s items and settings, and
          by whom, kept for 365 days. For a call started from a document, the document keeps a
          record of it for its Meetings: when it started and ended, the names of the people who were
          in it (up to 50), and the page its summary was written to and the plan its actions were
          sent to. An invitation to a call waits in the Inbox for a day.
        </li>
        <li>
          <strong>Images and files you upload</strong> are kept in Cloudflare object storage, with
          the file&rsquo;s original name. Before a JPEG is stored, identifying metadata such as GPS
          location and camera details is stripped from it; other kinds (PNG, WebP, GIF and PDF) are
          stored as they were uploaded. An uploaded image that no document uses is removed by a
          daily clean-up once it is more than 30 days old.
        </li>
        <li>
          <strong>Walkthroughs you record.</strong> Calls are never recorded. A walkthrough is
          different: in livediagram, livedocuments, livedesign, liveplanner and liveknowledge you
          can choose to record one, a narrated tour of a document. Only after you press Start
          Recording does the app record your voice, and your camera if you leave it on, with where
          you move around the document and point. The recording is stored in Cloudflare object
          storage with the document, for the people who can open it. Elements you hide from it are
          left out of what is stored. Deleting the walkthrough, purging its document from the Trash
          or deleting your account deletes it.
        </li>
        <li>
          <strong>A guest id.</strong> If you use an app without an account, liveworkspace.app gives
          your browser a random guest id, the same in every app, to link your documents to your
          browser. It is not tied to your name or email. We note the day it was last handed to an
          app. If you later sign in or create an account, what you made as a guest becomes your
          account&rsquo;s.
        </li>
        <li>
          <strong>Your display name and colour</strong>, the ones collaborators see, against your
          guest id or account. liveworkspace.app keeps them, so they are the same in every app; an
          account shows its own name until you choose a display name.
        </li>
        <li>
          <strong>Connected AI tools, if you connect one.</strong> If you connect a tool through our
          MCP server (mcp.liveworkspace.app), we store the tool&rsquo;s registration (its name and
          redirect address, for 200 days after it last signs in), or, if it describes itself with a
          page on its own website, we fetch that page and keep a copy for 24 hours. The tool is
          given tokens of its own, never your account&rsquo;s: we keep the account token you
          approved it with, sealed so that only the tool&rsquo;s own tokens open it, with a record
          of each sign-in and of its live tokens, for as long as they last (an access token lasts an
          hour, a refresh token 90 days). We also keep the ids of the last few tokens it was given
          (never the tokens), which apps you let it reach and the name the tool gives itself (each
          against a one-way hash of its token, never the token, for as long as the token lasts),
          short-lived sign-in codes that expire within minutes, and for an hour a count of
          registrations from your network address, to stop abuse.
        </li>
        <li>
          <strong>Form responses.</strong> Each response to a form you publish is stored in your
          document, holding only what the person typed. People filling in a form need no account,
          and we store no name, account or browser id for them. A report about a form stores its
          reason, an optional note, a random key kept in the reporter&rsquo;s browser and a one-way
          hash of their network.
        </li>
        <li>
          <strong>Votes from guests.</strong> To stop one person voting many times, a guest&rsquo;s
          vote stores a one-way hash of their network address combined with the document&rsquo;s id.
          It is deleted with the document. Ideas and upvotes on a liveplanner public roadmap are
          kept against a random key your browser keeps instead.
        </li>
        <li>
          <strong>Operational logs.</strong> Our host, Cloudflare, keeps standard request logs that
          help us run the service securely.
        </li>
      </ul>
    ),
  },
  {
    id: 'the-community',
    title: 'The Community',
    body: (
      <>
        <p>
          Each app&rsquo;s Community is a public gallery of documents people choose to share, and a
          forum to talk about the apps. Its posts, likes, copies, reports and the forum are kept by
          liveworkspace, in one database for every app&rsquo;s Community; the documents themselves
          stay in each app.
        </p>
        <ul>
          <li>
            <strong>A post</strong> holds the title, description, category and tags you write, which
            document it shows, when you shared it, and its like and copy counts. Your account, and
            the display name, colour and picture to credit you with, are stored with it so you can
            manage it, but never shown while it is anonymous: the post appears as Anonymous, or, if
            you turn that off, with your display name and picture. Removing the post, or deleting
            the document or your account, deletes it.
          </li>
          <li>
            <strong>Likes, copies and reports</strong> are stored against a random key your browser
            keeps for the Community, not against you, with a one-way hash of your network combined
            with the post&rsquo;s id, so one network can add only a few. A report stores its reason
            and an optional note too. Reports are counted automatically; nobody reads them by hand.
          </li>
          <li>
            <strong>The Forum</strong> is one forum for every app, beside the gallery. Anyone can
            read it; posting, replying and reacting need an account. A topic or reply holds the
            words you write (a title of up to 120 characters and a body of up to 5,000), its
            category and app, and the name your account shows, which is public with it, never an
            email address. Each one is read by a safety model before it is listed (see{' '}
            <a href="#ai-features">AI features</a>); one that does not pass is shown only to you.
            Anyone can report a topic or reply, without an account, and one that three people on
            three networks report is hidden; a report keeps its reason, an optional note, a random
            key and a one-way hash of the reporter&rsquo;s network for 90 days. You can edit or
            delete your own, and closing your account removes everything you wrote there, replies
            under your topics included.
          </li>
          <li>
            <strong>Posts are public.</strong> Anyone can find, view and copy a shared document, and
            it shows the document&rsquo;s latest version, including its document and tab names,
            until you remove it. Comments are never shown with it. Copies people made before you
            removed it remain theirs.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'ai-features',
    title: 'AI features',
    body: (
      <>
        <p>
          The AI features run only when someone uses them, or when an automation or check that
          someone set up runs them, and only where an AI provider is set up. In Settings, AI, you
          choose which AI answers: built-in AI or your own key.
        </p>
        <ul>
          <li>
            <strong>Built-in AI</strong> is included with every app, with daily limits. It runs on
            Cloudflare Workers AI, through each app&rsquo;s own Cloudflare account, so what you ask
            about is answered by Cloudflare for us and goes to no one else. liveplanner&rsquo;s
            built-in AI calls pass through Cloudflare&rsquo;s AI Gateway on its account on the way,
            which is Cloudflare too. The one exception is livediagram&rsquo;s sticky-note reader,
            whose built-in reading is done by Google (see{' '}
            <a href="#livediagram-sticky-notes">livediagram</a>).
          </li>
          <li>
            <strong>Your own key, or your team&rsquo;s.</strong> You can save an Anthropic (Claude)
            or OpenAI key, and a team&rsquo;s admins can save one for the team, for the model calls
            in every app. When you save it we check it once with that provider, then keep it
            encrypted in your liveworkspace account: it is never shown to a browser again (only its
            last four characters, so you can tell keys apart), never included in a download of your
            data, and deleted with your account (a team&rsquo;s with the team). We email you
            whenever a key is added, replaced or removed. A call on a key goes to that provider,
            billed to the key&rsquo;s owner, and is governed by the provider&rsquo;s own terms and
            privacy policy; a key that fails is never quietly swapped for built-in AI.
          </li>
          <li>
            <strong>What the features send.</strong> Only what that feature needs, to the AI chosen
            for it:
            <ul>
              <li>
                <strong>Ask AI</strong> (signed in only; liveknowledge has Ask in a tab of its own)
                sends your question, the earlier turns of that conversation and the words of the
                item that is open, up to 24,000 characters of them. Asked from Search, it sends the
                names of the items, folders, teams and tabs it found for you instead. The
                conversation stays in your browser until you reload and is not stored by us. On a
                livedesign 3D model, Ask AI sends your instruction, the earlier turns and the model
                as data: its plate and each part&rsquo;s shape, size, place, turn, colour, name and
                words, never a drawing&rsquo;s or an imported model&rsquo;s shape.
                liveplanner&rsquo;s Ask on a plan sends the tab that is open.
              </li>
              <li>
                <strong>Writing and drafting.</strong> livedocuments&rsquo; AI actions on selected
                text send that text and what you ask for, and Describe a Page and Describe a
                Document send the words you write. liveplanner&rsquo;s Describe a Plan and Describe
                a Form send the words you write. livediagram&rsquo;s Draw with AI sends your
                request, an outline of the tab (up to 600 elements), what you selected and the
                earlier turns; its summary for Send to Knowledge Base sends the elements you chose.
              </li>
              <li>
                <strong>Add from Photo</strong> in liveplanner sends a small copy of your photo,
                without its location, with the card type&rsquo;s fields, the column&rsquo;s name and
                up to 50 of the plan&rsquo;s labels, to suggest the card; it never sends your name,
                the plan&rsquo;s name or other cards, and neither the photo sent nor the answer is
                stored or logged. The photo is kept only if you keep it on the card, like any
                attachment.
              </li>
              <li>
                <strong>Automations.</strong> Where an app has them,{' '}
                <strong>Summarise with AI</strong> and a rule&rsquo;s AI steps send the item&rsquo;s
                text or the card, and <strong>Describe a Rule</strong> only the item&rsquo;s tab
                names and the kinds of trigger and step. An automation&rsquo;s own AI steps always
                run on built-in AI.
              </li>
              <li>
                <strong>livehuddle&rsquo;s Write With AI</strong>, when you wrap up a call started
                from a document, sends the notes on the Space&rsquo;s boards.
              </li>
              <li>
                <strong>liveknowledge.</strong> Ask, Draft a Page, Describe to Set Up, Describe
                Structure (the page&rsquo;s title, your words and the knowledgebase&rsquo;s page
                titles), Send to Diagram (the words you selected and the page&rsquo;s title) and the
                background check for pages that disagree send the pages&rsquo; passages. A
                course&rsquo;s Draft for Me sends a page, and a learner&rsquo;s short answer is
                marked by AI: their answer, the question and the model answer are sent to the AI the
                knowledgebase uses, which may be its owner&rsquo;s own key, never the
                learner&rsquo;s. A knowledgebase can have a key of its own, kept encrypted in its
                own room and never sent back to a browser but for its last four characters. We log
                how many passages were sent and which model answered, never the question, the
                passages, the answer or a key.
              </li>
            </ul>
          </li>
          <li>
            <strong>The Community Forum.</strong> Every post, reply and edit is read, with its
            author&rsquo;s name, by a safety model on Cloudflare Workers AI before anyone else sees
            it.
          </li>
          <li>
            <strong>Connected AI tools</strong>, such as Claude, read and change your documents
            through our MCP server or our API, as does the command line, with the account or API
            token you approved. A tool sees only what that account or token can open. What the tool
            does with what it reads is governed by its own terms and privacy policy.
          </li>
        </ul>
        <p>
          We do not use your documents to train AI models, and we do not share them with an AI
          provider except to answer something you asked.
        </p>
      </>
    ),
  },
  {
    id: 'linking-items-across-apps',
    title: 'Linking items across apps',
    body: (
      <ul>
        <li>
          <strong>Connected tabs.</strong> A tab in one item can open another item, in any app. To
          make it, you need the right to share the other item, and we make an ordinary share link on
          it for the connection, at the role you choose, which anyone who can open the first item
          then follows. liveworkspace.app keeps a record of the connection: which two items, and
          that link. Removing the tab, or deleting the link from the other item&rsquo;s Share, ends
          it.
        </li>
        <li>
          <strong>Live embeds.</strong> An item can be shown live, and read only, inside another.
          The embed shows each reader what that reader&rsquo;s own account can already open, never
          more; a reader without access sees a blurred preview and the item&rsquo;s name, and can
          ask for access.
        </li>
        <li>
          <strong>Send to Plan.</strong> When you turn something into a liveplanner card, the card
          is made as you, with the words you sent, and linked back to where it came from.
        </li>
      </ul>
    ),
  },
  {
    id: 'image-search',
    title: 'Image search',
    body: (
      <p>
        In livediagram, livedocuments, livedesign, livehuddle and liveknowledge, and in liveplanner
        Forms, the image picker&rsquo;s Search tab sends your search words from your browser to{' '}
        <strong>Openverse</strong>, run by the WordPress Foundation, which sees them and your IP
        address under its own privacy policy; our servers never see the search. A picture you pick
        is downloaded from its original host and stored like any image you upload.
      </p>
    ),
  },
  {
    id: 'anonymous-product-analytics',
    title: 'Anonymous product analytics',
    body: (
      <>
        <p>
          To learn which features actually help, the apps and the Explorer on liveworkspace.app
          record anonymous, first-party product events, such as &ldquo;a document was
          created&rdquo;. Each event is a few fixed labels (a category, an action and an optional
          type) and the app it came from (the Explorer&rsquo;s count for the app it shows, or for
          liveworkspace.app). Events never include anything that identifies you or your work: no
          names, no content, no account id, no IP address. Page views are counted the same way, with
          ids and anything after a <code>?</code> or <code>#</code> removed in your browser first,
          as are errors (only a generic kind) and timings (only the range they fell in).
        </p>
        <p>
          Your browser sends them straight to liveworkspace&rsquo;s telemetry service at
          liveworkspace.app, without cookies, which keeps them in its own database, apart from your
          documents and account, for 60 days. To tell a sign-up from a sign-in, an app&rsquo;s
          server counts each once, when it completes, and liveworkspace.app remembers that an
          account has been seen in that app before (deleted with the account). Only the totals are
          published. The data is never sold or shared: the only place it goes beyond our own use is
          the public <a href="/telemetry">telemetry dashboard</a>, which shows exactly the totals we
          see. You can turn off the events your browser sends: signed in, one setting turns them off
          in every app and on liveworkspace.app; as a guest, in each app&rsquo;s Settings, and on
          liveworkspace.app your browser&rsquo;s Global Privacy Control or Do Not Track does. A few
          totals are counted by our servers and can&rsquo;t be turned off: sign-ups and sign-ins,
          first visits to a share link, multiplayer sessions, changes made by connected AI tools,
          team and API token changes, automation runs, forms filled in and reported, emails sent and
          server errors.
        </p>
        <p>
          To learn which channels bring new people (a launch post, a comparison page, a shared link,
          a search), the first time your browser lands on an app or on liveworkspace.app the page
          keeps where it came from in a first-party cookie for 90 days: the campaign labels in the
          link (<code>utm_source</code>, <code>utm_medium</code>, <code>utm_campaign</code> and{' '}
          <code>ref</code>), the name of the site that sent you, and the kind of page you landed on.
          A link from one of our sites to another carries it along. If you then create an account,
          the app&rsquo;s server counts the sign-up under one fixed channel label, such as
          &ldquo;Search&rdquo; or &ldquo;Share&rdquo;, and nothing else from the cookie is stored or
          sent anywhere. It is kept only where the events above may be: not when you have turned
          them off, and not when your browser sends Global Privacy Control or Do Not Track.
        </p>
      </>
    ),
  },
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
            cookies, each lasting from a minute to 15 minutes, carry the sign-in safely between our
            sites. Each app also remembers that you signed out, and liveworkspace.app whether to
            open your Explorer, for up to 400 days.
          </li>
          <li>
            <strong>As a guest.</strong> If you use an app without an account, liveworkspace.app
            sets a cookie holding your guest id.
          </li>
          <li>
            <strong>Connecting GitHub</strong> in liveplanner sets a short-lived cookie to finish
            the connection.
          </li>
          <li>
            <strong>Local storage.</strong> The apps keep your guest id, your preferences (also
            saved to our database so they follow you), your Community key, the passwords you have
            entered for share links (so you aren&rsquo;t asked again) and the day you last used the
            app (for the anonymous count of returning visitors) in your browser&rsquo;s local
            storage, documents in Offline Mode in its IndexedDB, and short-lived sign-in state in
            its session storage. liveworkspace.app keeps your light or dark choice there.
          </li>
          <li>
            <strong>Where you came from.</strong> Each app and liveworkspace.app may also keep the
            first-touch cookie described under anonymous product analytics, which holds no id and is
            never shared.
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
            account, a one-time reminder a week before an API token expires, a note whenever your
            own or your team&rsquo;s AI key is added, replaced or removed, a link when a download of
            your data, or of a team&rsquo;s you are an admin of, is ready (or a note if it failed),
            and a note if one of your forms is suspended after reports.
          </li>
          <li>
            <strong>Notifications about your work</strong>: when someone first opens a document you
            shared, comments on one you own, fills in one of your forms, answers a team invitation
            you sent, asks you to approve something, assigns you an action or mentions you. A
            mention quotes the comment (up to about 280 characters); an assigned action includes its
            name and the start of its description. In liveknowledge, also when a page you look after
            needs a review, disagrees with another or had a change turned down, when a page is
            marked for you to read (with reminders), and a digest of changes to pages you watch.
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
          an account are never emailed, apart from team invitations and what follows from them, and
          an automation&rsquo;s email to an address someone typed in.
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
          If you add a connection to an item (for your own items, or as a team&rsquo;s admin for the
          team&rsquo;s), the item&rsquo;s automation rules can post messages through it to the
          address you choose: any HTTPS address, a Slack channel or a Microsoft Teams channel. Each
          message holds the item&rsquo;s name and link, the rule&rsquo;s name, and the words the
          rule wrote, which can include a short detail such as the opening words of a comment. What
          happens to it there is governed by that service&rsquo;s own terms and privacy policy.
        </p>
        <p>
          We keep each connection&rsquo;s name, and its address and signing secret (both encrypted,
          apart from the address&rsquo;s host name), with its last 20 deliveries (the kind of
          message, when, the item&rsquo;s name, who acted, the detail it carried, and the answer
          that came back). Your own connections are deleted with your account; a team&rsquo;s are
          paused when the person who added it stops being one of its admins.
        </p>
      </>
    ),
  },
  {
    id: 'downloading-your-data',
    title: 'Downloading your data',
    body: (
      <p>
        If you have an account, you can download everything you own, in every app, as one file: your
        documents, a picture of each tab, the comments you wrote in them, your profile and the
        images you uploaded. A team&rsquo;s admins can do the same for the team&rsquo;s documents.
        The file is built on our servers and kept in Cloudflare object storage until its link
        lapses, 3 days after it is ready, when it is deleted. The link only works while you are
        signed in as the account it was made for.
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
              If you buy Pro or Pro for Teams, <strong>Stripe</strong> sells it to you as the
              merchant of record: it takes your card and billing details on its own pages, works out
              and collects the tax, and sends your receipts and invoices, under its own privacy
              policy. We never see your card. We give Stripe your account id, your email address
              (the first time you buy), a team plan&rsquo;s team name and how many members it pays
              for, and the currency, chosen from the country your connection comes from. From Stripe
              we keep its customer and subscription ids, the plan, its state, the number of members,
              the currency, the amount and the billing dates. When a team member asks the
              team&rsquo;s admins for Pro, we keep who asked, their name and their note.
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
            <strong>Cloudflare</strong>: hosting, databases, image and file storage, Turnstile on
            the sign-in pages, delivering every email we send, sign-in codes included, receiving
            email sent to a liveplanner board, built-in AI (Workers AI, and AI Gateway for
            liveplanner) and relaying livehuddle&rsquo;s calls.
          </li>
          <li>
            <strong>Google</strong>: sign-in with Google, if you choose it, showing your Google
            picture, if you have one, Google Drive, if you connect it, and, in livediagram, reading
            handwriting from a photo of sticky notes (Gemini).
          </li>
          <li>
            <strong>Anthropic or OpenAI</strong>: only if you, your team or a knowledgebase saved a
            key with that provider, and only for the model calls that run on it (see{' '}
            <a href="#ai-features">AI features</a>).
          </li>
          {proOn() && (
            <li>
              <strong>Stripe</strong>: selling a paid plan, as the merchant of record, on its own
              pages (see <a href="#paying-for-pro">Paying for Pro</a>).
            </li>
          )}
          <li>
            <strong>GitHub</strong>: only if you connect a liveplanner plan to it (see{' '}
            <a href="#liveplanner-connections">liveplanner</a>).
          </li>
          <li>
            <strong>Your browser&rsquo;s push service</strong> (Google, Mozilla, Apple or
            Microsoft): delivering phone notifications, encrypted, if you turn them on.
          </li>
        </ul>
        <p>
          The editors, and liveknowledge&rsquo;s published sites, load fonts from{' '}
          <strong>Google Fonts</strong>, and an embedded video, link card or website loads from its
          provider, which sees the viewer&rsquo;s IP address. Link previews are fetched by our
          server. A connection&rsquo;s messages go where you point it. The command line checks the
          public npm registry for a newer version of itself. An app that uses anyone else says so in
          its section below.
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
        in the United States too. Where personal data goes outside the UK or the EEA, we rely on the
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
        with a password or an expiry, and revoking a link stops further access through it.
      </p>
    ),
  },
  {
    id: 'keeping-and-deleting-your-data',
    title: 'Keeping and deleting your data',
    body: (
      <>
        <p>
          You can delete any document you own at any time. It waits in the Trash for 7 days on Free
          or 30 on Pro so you can restore it, and is then removed for good, with its content,
          comments, earlier versions, share links, walkthroughs and form responses. A document left
          empty and untouched for 30 days moves to the Trash on its own.
        </p>
        <p>
          You can delete your account yourself from <strong>Settings</strong>, then{' '}
          <strong>Account</strong>, then <strong>Delete Account</strong>, in any app, with a code we
          email you to confirm it. Your liveworkspace account closes, for every app at once: the
          documents you own in every app (the Trash included), your folders, images and preferences,
          your account details and Google picture address, sessions, API tokens, sign-in records,
          phone notification devices, your own AI key and any team AI key you set, your Forum posts
          and your own connections are deleted, starting straight away (a document&rsquo;s app
          confirms it has gone, and is asked again until it does). We also disconnect your Google
          Drive and delete any download of your data at the same time; if either fails, the Drive
          access ends when you remove it in your Google account, and a download is deleted by itself
          after 3 days. You leave every team (a team you ran alone goes; one you were the only admin
          of passes to its longest-standing member). Documents that belong to a team stay with the
          team.
        </p>
        <p>
          Other things are kept only as long as they are useful: anonymous product events for 60
          days, changes made by connected AI tools for 30 days, so they can be undone, Timeline
          entries for 30 days, Inbox updates for 14, Forum reports for 90 and a team&rsquo;s log for
          365. A guest&rsquo;s documents have no account to delete: remove them in the Explorer, or
          ask us. A guest id that no app has been handed for 400 days can&rsquo;t be used again, so
          its preferences, display name and colour are then deleted, and so is every document it
          owns, the Trash included, as a closed account&rsquo;s are.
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
  {
    id: 'security',
    title: 'Security',
    body: (
      <p>
        Every request is checked for authentication and access. If you find a security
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
          If you connect Google Drive in Cloud Sync, liveworkspace asks Google for access to{' '}
          <strong>only the files it creates, or that you open with it</strong> (the{' '}
          <code>drive.file</code> scope), and to appear in Drive&rsquo;s Open with menu (
          <code>drive.install</code>). It cannot see any other file in your Drive.
        </p>
        <ul>
          <li>
            Our Drive service keeps a copy of your own work, from every app, in those files, and
            brings renames, moves and deletions you make in Drive back to your work. It runs on our
            servers, so it keeps up whether or not you have a tab open.
          </li>
          <li>
            We store an encrypted refresh token, the Google account you connected, the ids and names
            of the files and folders liveworkspace created and how they are arranged, a copy of the
            Explorer listing it mirrors (names and dates), and the state it last wrote to them.
          </li>
          <li>
            We use Google user data only to provide the sync you asked for. We do not use it for
            advertising, sell it or use it to train AI models, and nobody reads it unless you ask us
            to for support, it is needed for security, or the law requires it.
          </li>
          <li>
            Disconnecting, or deleting your account, revokes access at Google and deletes what we
            stored. Your files stay in your Drive.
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
            your browser&apos;s sign-in, and keeps it only in the browser&apos;s memory for the
            session, never on disk. It reads your name and email to greet you and show your teams.
          </li>
          <li>
            <strong>On your device.</strong> Your extension settings are kept in your browser&apos;s
            storage, which your browser may sync between your own devices. To open quickly, it keeps
            your latest lists and item previews on your device. They are deleted when you sign out
            or remove the extension.
          </li>
          <li>
            <strong>Pages you use it on.</strong> It reads the page you are on only when you use it
            there: Capture, clipping a selection, Make a Card, Ask AI or the command bar. What you
            choose (the page&apos;s title and address, the part you capture or select, your note) is
            saved to your liveworkspace account, where you chose to put it. Ask AI sends the
            page&apos;s text to answer your question, as described under{' '}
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
            sharing your work, signing you in, the emails and notifications about your account and
            your work, and a paid plan. This is needed to perform our agreement with you (the Terms
            of Use).
          </li>
          <li>
            <strong>To keep the service secure and working well</strong>: session records, abuse
            checks and rate limits, reports, logs, the anonymous product events, the first-touch
            channel, onboarding tips, and the invitations and automation emails other people send.
            This is our legitimate interest in running a safe, useful service, weighed against
            yours; you can object at any time (see <a href="#your-rights">Your rights</a>), and turn
            the events and tips off in Settings.
          </li>
          <li>
            <strong>What you turn on yourself</strong>: phone notifications, Google Drive, a
            connected tool, your own AI key, the browser extension&rsquo;s Live Links and a
            Community post with your name on it. This rests on your consent, which you can withdraw
            at any time by turning it off.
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
            <strong>See your data</strong>: Settings, Your Data, Download Your Data gives you
            everything you own as one file, or ask us for a copy of what we hold about you.
          </li>
          <li>
            <strong>Correct it</strong>: change the name others see, and whether your Google picture
            shows, in Settings, Profile, or ask us to correct anything else.
          </li>
          <li>
            <strong>Delete it</strong>: delete documents yourself, or your whole account from
            Settings, Account, Delete Account, or ask us.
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

  ...APP_SECTIONS,
];

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      path="/privacy"
      updated={LEGAL_UPDATED}
      highlights={HIGHLIGHTS}
      sections={SECTIONS}
      intro={
        <p>
          liveworkspace is a family of apps built to need as little of your data as possible. This
          policy covers all of them, and the one account you sign in with. What every app does is
          said once; what only one app does is under <a href="#app-by-app">App by app</a>. It sits
          alongside our <a href="/terms">Terms of Use</a>.
        </p>
      }
    />
  );
}
