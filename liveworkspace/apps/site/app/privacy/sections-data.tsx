// The privacy policy's opening sections: accounts, what the apps store, community, AI and analytics (page.tsx).
import type { LegalSection } from '@/components/LegalPage';

export const DATA_SECTIONS: LegalSection[] = [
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
            the address with a 6-digit code we email you from sign-in@liveworkspace.app, or by
            continuing with Google, in which case we take your name and email from Google
            (Google&rsquo;s basic profile and email permissions only) and keep the record Google
            returns for that sign-in, or with GitHub, in which case we take your public GitHub name
            and the primary email address GitHub has verified (GitHub&rsquo;s email permission
            only), and keep your GitHub account&rsquo;s id and the access GitHub returns for that
            sign-in. We never take your GitHub picture or repositories, and we never ask for a
            password.
          </li>
          <li>
            <strong>Your sessions.</strong> Signing in starts a session that lasts 7 days and is
            renewed while you use it. With each one we keep the network (IP) address and the browser
            you signed in from, to keep your account secure, and delete it 7 days after the session
            ends. When you approve a connected tool or the command line with a code, we show roughly
            where the request came from (the city and country Cloudflare reports, never the address)
            until the code expires.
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
            and picture, and the spaces you are in, and keep a record of which apps you have signed
            in to, and when you first did, so you aren&rsquo;t asked again.
          </li>
          <li>
            <strong>Your spaces.</strong> A team is a space, and so is the one made for you when you
            sign up, which is named after you. We keep each space&rsquo;s name, and for each member
            their account, email address and role. If you invite someone, we store the address you
            typed and email them the invitation, with up to three reminders (after a day, a week and
            three weeks) while nobody has answered it, each with a link to decline it. It waits on
            liveworkspace.app until they accept or decline it, or until 28 days pass unanswered,
            when it expires and they are not emailed again. An invitation that was declined,
            withdrawn or never answered is deleted 90 days after it ends. When someone leaves a
            space or is removed, we keep that they were in it, with their email address, until they
            close their account. The token an app gets when you sign in also lists the spaces you
            are in, which is how we decide who may open the work in them. The apps keep no copy of
            that list. If a team belongs to an organisation, the organisation&rsquo;s admins, its
            email domains and requests to join it are kept too.
          </li>
          <li>
            <strong>People you add to your own space.</strong> The space made for you is private
            while you are the only one in it. The first time you invite a person or turn on its join
            link, we ask you first, and nobody is added until you agree. From then on, everyone in
            it can see and edit everything in it, including what you made while you were alone in
            it, its Archive and every picture in its gallery, and can see your name, your email
            address and who else is in it. They never see your Inbox, your settings, your AI key or
            anything in another space. If people were already in your space when it changed over
            from My Work (see below), we email you a week before they can see the pictures you had
            in your gallery until then. A picture placed in a document shows to everyone who can
            open it. What people make in the space stays in it. Nobody owns it: any admin can change
            what people can do in it or remove them, you included, and someone removed loses access
            within 15 minutes. If you are removed from the only space you have, you get a new, empty
            one. We keep the same details about the people in it as about a team&rsquo;s members.
          </li>
          <li>
            <strong>Your default space.</strong> If you choose a space for your new files other than
            your own, we keep which one, so every app puts them there. In a shared space, everyone
            in it can see them.
          </li>
          <li>
            <strong>If your own space is still called My Work.</strong> Accounts made before spaces
            had names see My Work until theirs changes over, which happens by itself and adds nobody
            to it. Until then it is yours, not shared equally: nobody can remove you from it, what
            the people you add make there is yours, and they never see your image gallery.
          </li>
          <li>
            <strong>API tokens, if you create them.</strong> We store a one-way hash of each token
            (never the token itself), its name, whether it is read-only, and when it was last used.
            A token works in every app, expires after six months, is deleted 30 days after it
            expires or is revoked, and goes with your account. An app that a token is used with
            keeps a note of that token (never the secret) and of anything paired through it, such as
            a workbench.
          </li>
          <li>
            <strong>Your onboarding emails.</strong> Which of the onboarding emails we have sent
            you, which milestone emails each app has sent you, the app you signed up through, and
            when you last saved something in any app, which is how we know whether to nudge you.
          </li>
          <li>
            <strong>Keeping abuse out.</strong> The sign-in pages use Cloudflare Turnstile to check
            you are a person, and we count code requests per network address and per email address
            for a minute at a time, and per email address for a day (against a one-way hash of the
            address), so nobody can flood an inbox. Codes expire after 10 minutes, are stored only
            as a hash and are deleted after a day.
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
          has, stays in your browser and its content never reaches our servers, unless you use an AI
          feature on it or add a web link to it (our server fetches the link&rsquo;s preview). Only
          its name, when it last changed and whether it is archived are sent, so your Explorer can
          list it (see Offline files, under Cookies and local storage). A guest&rsquo;s new
          documents start Offline; someone signed in starts theirs on our servers. Either can move a
          document between the two. A document on our servers also keeps a few earlier versions of
          itself, for its Snapshots and Version History: on Free the latest 5 snapshots, each for 7
          days, and on Pro the latest 50 with no age limit, plus up to 5 kept by automation rules;
          livedocuments&rsquo; automatic versions are kept 7 days on Free and with no age limit on
          Pro, and liveknowledge&rsquo;s for 30 days on both. They are deleted with the document.
        </li>
        <li>
          <strong>Your Explorer.</strong> liveworkspace.app keeps one list of what you make in every
          app, so the Explorer in each app can show all of it: each document&rsquo;s title, app, who
          made it, its space, folder and Trash state, whether you pinned it, its share links and who
          opened them signed in, when you last opened it and how often on each of the last 14 days,
          and a small summary for its card (such as how many elements it has). For the Timeline it
          keeps what happened to each document (created, renamed, shared, commented on) and who did
          it, for 30 days, and for the Inbox it keeps, for each comment thread and action, who is in
          it, whether it is resolved or done, and the name of its latest author with the start of
          the latest comment (up to 500 characters); other Inbox updates are kept 14 days. A message
          an automation sends to your Inbox shows for 30 days, and a daily clean-up then deletes it.
          A plan card&rsquo;s status moves leave its assignees&rsquo; Inbox after 30 days too, but
          stay stored with the plan. A space&rsquo;s admins see a log of what was done to the
          space&rsquo;s items and settings, and by whom, kept for 365 days. For a call started from
          a document, the document keeps a record of it for its Meetings: when it started and ended,
          the names of the people who were in it (up to 50), and the page its summary was written to
          and the plan its actions were sent to. An invitation to a call waits in the Inbox for a
          day.
        </li>
        <li>
          <strong>Asking for access or approval.</strong> If you ask to open something, we keep your
          name, your note and the answer. If someone asks for an item to be approved, we keep who
          was asked, what each decided and their notes. Both stay with the item.
        </li>
        <li>
          <strong>The Library.</strong> Pieces you save to use again are kept with who saved them,
          and belong to you or to the space you saved them in.
        </li>
        <li>
          <strong>Images and files you add inside a document</strong> are kept in Cloudflare object
          storage, with the file&rsquo;s original name. Before a picture (JPEG, PNG, WebP or GIF) is
          stored, identifying metadata such as GPS location and camera details is stripped from it;
          a PDF, or a PNG, WebP or GIF that is damaged, is stored as it was uploaded. We also draw
          and keep preview pictures of your documents there, for their cards and links. An uploaded
          image that no document uses is removed by a daily clean-up once it is more than 30 days
          old.
        </li>
        <li>
          <strong>Files you upload to the Explorer</strong> are kept in Cloudflare object storage,
          each exactly as you sent it, with its name, size and type, who uploaded it and the space
          and folder it is in. Nothing is taken out of it: a photo keeps what the camera saved in
          it, which can include where it was taken, and whoever can open the file can download it
          with that in it. We also keep a small picture of a photo, PDF or video for its card. A
          file is kept until it is deleted for good, after the same days in the Trash as your
          documents. An upload that never finishes is removed by a daily clean-up once it is a day
          old.
        </li>
        <li>
          <strong>Walkthroughs you record.</strong> Calls are never recorded. A walkthrough is
          different: in livediagram, livedocuments, livedesign, liveplanner, liveknowledge and
          livesites you can choose to record one, a narrated tour of a document. Only after you
          press Start Recording does the app record that browser tab as a video, with your voice
          and, if you turn it on, your camera. Everything that shows in the tab is in it, apart from
          elements you hide before you start. The recording is stored in Cloudflare object storage
          with the document, for the people who can open it, and for anyone with its public link if
          someone turns one on. Deleting the walkthrough, purging its document from the Trash or
          deleting your account deletes it.
        </li>
        <li>
          <strong>A guest id.</strong> If you use an app without an account, liveworkspace.app gives
          your browser a random guest id, the same in every app, to link your documents to your
          browser. It is not tied to your name or email. We note the day it was last handed to an
          app. If you later sign in or create an account, what you made as a guest moves into your
          account&rsquo;s own space, where anyone else in that space can see it too.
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
          against a one-way hash of its token, never the token, for 200 days), short-lived sign-in
          codes that expire within minutes, and for an hour a count of registrations from your
          network address, to stop abuse.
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
          <strong>Feedback you send.</strong> Send Feedback, in every app&rsquo;s footer and on our
          pages, sends us the words and the feeling you choose, the app and the address of the page
          you are on, and, only if you add them, your email address for a reply and a picture of the
          part of the page you choose. In that picture, the words are covered and the images blurred
          on your device before it is sent. It goes to a liveplanner board of ours without your
          account&rsquo;s id, so closing your account does not remove it: ask us if you want it
          gone.
        </li>
        <li>
          <strong>How much a space uses.</strong> To apply each plan&rsquo;s limits we count, for
          each space and month, its automation runs, form responses, emails turned into cards, AI
          credits and call minutes, and keep the counts for 13 months. They are totals, never what
          was made or said.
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
            the document or your account, deletes it. One hidden after reports can&rsquo;t be
            removed: it stays hidden, and is deleted with your account.
          </li>
          <li>
            <strong>Likes and reports</strong> are stored against a random key your browser keeps
            for the Community, not against you, and copies against a one-way hash of your account or
            guest id, each with a one-way hash of your network combined with the post&rsquo;s id, so
            one network can add only a few. A report stores its reason and an optional note too.
            Reports are counted automatically; nobody reads them by hand.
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
            key and a one-way hash of the reporter&rsquo;s network for 90 days. You can edit your
            own unless it has been hidden after reports, and delete it at any time, and closing your
            account removes everything you wrote there, replies under your topics included.
          </li>
          <li>
            <strong>Posts are public.</strong> Anyone can find, view and copy a shared document, and
            it shows the document&rsquo;s latest version, including its document and tab names,
            until you remove it or it is hidden after reports. Comments are never shown with it.
            Copies people made before you removed it remain theirs.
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
          someone set up runs them, and only where an AI provider is set up. In a space with an AI
          key, that key answers, unless you choose built-in AI, and anywhere else built-in AI does.
          An automation&rsquo;s AI steps, and liveknowledge&rsquo;s courses and background check,
          never use a space&rsquo;s key. In Settings, AI, you can turn AI off for yourself, and an
          admin can for a space; neither stops the AI steps of an automation someone set up.
        </p>
        <ul>
          <li>
            <strong>Built-in AI</strong> is included with every app, within limits. It runs on
            Cloudflare Workers AI, in our own Cloudflare account, so what you ask about is answered
            by Cloudflare for us and goes to no one else. Questions asked in liveplanner can go
            through Cloudflare&rsquo;s AI Gateway on the way, which is also Cloudflare&rsquo;s.
          </li>
          <li>
            <strong>A space&rsquo;s AI key.</strong> A space&rsquo;s admins can save an Anthropic
            (Claude) or OpenAI key for it. Everyone in the space, and anyone who joins later, can
            then use the key in every app, for the work in that space alone. When it is saved we
            check it once with that provider, then keep it encrypted: it is never shown to a browser
            again (only its last four characters, to the space&rsquo;s admins), never included in a
            download of your data, and deleted when whoever added it leaves the space or closes
            their account, or with the space. We email the space&rsquo;s admins whenever a key is
            added, replaced or removed. A call on a key goes to that provider, billed to the
            key&rsquo;s owner, and is governed by the provider&rsquo;s own terms and privacy policy;
            a key that fails is never quietly swapped for built-in AI.
          </li>
          <li>
            <strong>What the features send.</strong> Only what that feature needs, to the AI chosen
            for it:
            <ul>
              <li>
                <strong>Ask AI</strong> (signed in only; liveknowledge has Ask in a tab of its own)
                sends your question, the earlier turns of that conversation and the words of the
                item that is open, up to 24,000 characters of them. Asked from Search, it sends the
                names of what it found for you instead (items, folders, teams, tabs, actions, help
                articles and settings). The conversation stays in your browser until you reload and
                is not stored by us; liveknowledge&rsquo;s Ask keeps more, below. On a livedesign 3D
                model, Ask AI sends your instruction, the earlier turns and the model as data: its
                plate and each part&rsquo;s shape, size, place, turn, colour, name and words, never
                a drawing&rsquo;s or an imported model&rsquo;s shape. liveplanner&rsquo;s Ask on a
                plan sends the tab that is open.
              </li>
              <li>
                <strong>Writing and drafting.</strong> livedocuments&rsquo; AI actions on selected
                text send that text and what you ask for, and Describe a Page and Describe a
                Document send the words you write. liveplanner&rsquo;s Describe a Plan and Describe
                a Form send the words you write, and its Catch Up summary sends counts of what
                changed and the numbers, titles and columns of up to 12 cards. livediagram&rsquo;s
                Draw with AI sends your request, an outline of the tab (up to 600 elements), what
                you selected and the earlier turns; its summary for Send to Knowledge Base sends the
                elements you chose, and Write with AI for a picture&rsquo;s description sends a
                small copy of the picture, or an outline of the tab.
              </li>
              <li>
                <strong>livesites.</strong> Describe It and Describe a New One send the words you
                write. Build with AI sends the new page&rsquo;s title and what the site already
                says.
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
                text or the card, and <strong>Describe a Rule</strong> the words you write with the
                item&rsquo;s tab names, or in liveplanner the names of the plan&rsquo;s columns,
                card types, fields and labels. An automation&rsquo;s own AI steps always run on
                built-in AI.
              </li>
              <li>
                <strong>livehuddle&rsquo;s Write With AI</strong>, when you wrap up a call started
                from a document, sends the notes on the Space&rsquo;s boards.
              </li>
              <li>
                <strong>livemanage&rsquo;s drafts</strong>, each only when the owner or an editor
                presses for it. Preparing a catchup sends the person&rsquo;s latest records and open
                reminders. Tidying notes or finding actions sends those notes. Drafting a review
                sends the records from its period. Generating one field sends what is on the form
                and, where useful, their records. Planning a journey sends what was typed and their
                job role. The person&rsquo;s name, email and photo are never added.
              </li>
              <li>
                <strong>liveknowledge.</strong> Ask, Draft a Page and the background check for pages
                that disagree send passages of the pages, and Ask also passages of files from our
                other apps that the knowledgebase uses and you can open. Describe to Set Up sends
                the words you write, Describe Structure your words, the page&rsquo;s title and the
                knowledgebase&rsquo;s name and page titles, and Send to Diagram the words you
                selected and the page&rsquo;s title. Your chats with Ask stay in your browser, the
                last 50 for each knowledgebase, until newer ones replace them or you clear the
                browser&rsquo;s storage. The knowledgebase keeps, without your name, questions its
                pages did not answer (the latest 500), so its editors can fill the gaps, and the
                questions each page did answer, for 30 days. A course&rsquo;s Draft for Me sends a
                page, and a learner&rsquo;s short answer is marked by AI: their answer, the question
                and the model answer are sent to the AI the knowledgebase uses, which may be its
                owner&rsquo;s own key, never the learner&rsquo;s. A knowledgebase can have a key of
                its own, kept encrypted in its own room and never sent back to a browser but for its
                last four characters. We log how many passages were sent and which model answered,
                never the question, the passages, the answer or a key.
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
          We do not use your documents to train AI models, and we share them with an AI provider
          only to run a feature described here.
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
          ask for access. The exception is what you publish: a file shown on a published
          knowledgebase or a published site can be seen by everyone who visits.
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
        In livediagram, livedocuments, livedesign, livehuddle, liveknowledge and livesites, and in
        liveplanner Forms, the image picker&rsquo;s Search tab sends your search words from your
        browser to <strong>Openverse</strong>, run by the WordPress Foundation, which sees them and
        your IP address under its own privacy policy; our servers never see the search. A picture
        you pick is downloaded from its original host, which sees your IP address too, and stored
        like any image you upload.
      </p>
    ),
  },
  {
    id: 'anonymous-product-analytics',
    title: 'Anonymous product analytics',
    body: (
      <>
        <p>
          To learn which features actually help, the apps, the help centre and liveworkspace.app
          record anonymous, first-party product events, such as &ldquo;a document was
          created&rdquo;. Each event is a few fixed labels (a category, an action and an optional
          type) and the app it came from (one from the Explorer names the app you were looking at,
          or liveworkspace.app). Events never include anything that identifies you or your work: no
          names, no content, no account id, no IP address. Page views are counted the same way, with
          ids and anything after a <code>?</code> or <code>#</code> removed in your browser first,
          as are errors (only a generic kind) and timings (only the range they fell in).
        </p>
        <p>
          Your browser sends them straight to liveworkspace&rsquo;s telemetry service at
          liveworkspace.app, without cookies, which keeps them in its own database, apart from your
          documents and account, for 60 days. To tell a sign-up from a sign-in, an app&rsquo;s
          server counts each once, when it completes, and liveworkspace.app remembers that an
          account has been seen in that app before (deleted with the account). It counts how you
          signed in too, by the method&rsquo;s name alone (Email, Google or GitHub), and keeps
          nothing about it beside your account or session. To estimate how many new visitors are
          people and how many are bots, your browser and our server check for signs of automation as
          the event arrives, and keep only the word &ldquo;Real&rdquo; or &ldquo;Bot&rdquo;, never
          what they checked. It is a likelihood, not a certainty. Only the totals are published. The
          data is never sold or shared: the only place it goes beyond our own use is the public{' '}
          <a href="/telemetry">telemetry dashboard</a>, which shows exactly the totals we see. You
          can turn off the events your browser sends: signed in, one setting turns them off in every
          app and on liveworkspace.app; as a guest, in each app&rsquo;s Settings, and on
          liveworkspace.app your browser&rsquo;s Global Privacy Control or Do Not Track does. The
          help centre on liveworkspace.app follows the same setting when you are signed in, and
          those two browser settings whether you are or not. Other totals are counted by our servers
          and can&rsquo;t be turned off, such as sign-ups and sign-ins, accounts closed, first
          visits to a share link, multiplayer sessions, AI features used, what connected AI tools
          read and change, team, API token and GitHub connection changes, automation runs, forms
          filled in and reported, cards made by email, roadmap ideas, emails sent and server errors.
          They are as anonymous as the rest.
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
          sent anywhere. It is kept only if you accept it in the cookie choice at the bottom of the
          page, and only where the events above may be: not when you have turned them off, and not
          when your browser sends Global Privacy Control or Do Not Track.
        </p>
      </>
    ),
  },
];
