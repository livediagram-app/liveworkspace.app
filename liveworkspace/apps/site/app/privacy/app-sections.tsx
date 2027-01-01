// What only one app does beyond the rest, under App by app on the privacy policy (page.tsx).
import type { LegalSection } from '@/components/LegalPage';

export const APP_SECTIONS: LegalSection[] = [
  {
    app: 'livediagram.app',
    id: 'livediagram-sticky-notes',
    title: 'Reading sticky notes from a photo',
    body: (
      <>
        <p>
          When you import a photo of sticky notes, signed in or not, the notes are found in your
          browser, and crops of them are sent through our API to built-in AI (
          <strong>Cloudflare</strong> Workers AI) to read the handwriting, or, if an AI key of the
          space it is in applies, to that key&rsquo;s provider. We do not store the crops. If they
          are read on your device instead (your choice, AI turned off, or the day&rsquo;s limit
          used), nothing is sent: your browser downloads the reading model once from{' '}
          <strong>Hugging Face</strong>, which sees your IP address.
        </p>
        <p>
          livediagram&rsquo;s other AI features (Draw with AI, and the summary for Send to Knowledge
          Base) are under <a href="#ai-features">AI features</a>.
        </p>
      </>
    ),
  },
  {
    app: 'liveplanner.app',
    id: 'liveplanner-connections',
    title: 'GitHub, Email to Board and calendars',
    body: (
      <>
        <p>
          liveplanner&rsquo;s boards, sheets, dashboards and forms are stored as described under{' '}
          <a href="#what-the-apps-store">What the apps store</a>, and what its AI features send is
          under <a href="#ai-features">AI features</a>. Beyond those:
        </p>
        <ul>
          <li>
            <strong>GitHub.</strong> If a plan&rsquo;s editor connects it to liveplanner&rsquo;s
            GitHub App, we keep the installation, the GitHub account it belongs to, who connected it
            and when, and the repositories chosen. GitHub then tells us about pull requests in those
            repositories, and for each we keep its address, title, state, latest commit and the
            cards it names, so cards can show it and automations can act on it. Disconnecting ends
            it.
          </li>
          <li>
            <strong>Email to Board.</strong> A board can have its own secret address. Mail sent to
            it is received by Cloudflare, checked, and turned into a card: its subject, message,
            pictures and the sender&rsquo;s address go on the card. We also count, for an hour, how
            much each sender has sent, to stop floods.
          </li>
          <li>
            <strong>Calendar feeds.</strong> A plan, or your own work, can be subscribed to from a
            calendar app through a secret link, which shows the cards&rsquo; titles and dates to
            whatever calendar holds the link. We keep only a one-way hash of the link, and Reset
            Link stops the old one.
          </li>
        </ul>
      </>
    ),
  },
  {
    app: 'livedocuments.app',
    id: 'livedocuments-reader-insights',
    title: 'Reader Insights',
    body: (
      <>
        <p>
          livedocuments&rsquo; articles, slides and infographics are stored as described under{' '}
          <a href="#what-the-apps-store">What the apps store</a>, and what its AI actions and
          Describe a Page and Describe a Document send is under{' '}
          <a href="#ai-features">AI features</a>.
        </p>
        <p>
          A document&rsquo;s owner and its Editors can see who opened it and how far they read
          (Reader Insights). When you read someone else&rsquo;s shared document while its owner has
          this on, the document says so with a line at the top (&ldquo;The owner can see that you
          opened this&rdquo;), and we keep, in that document&rsquo;s own storage: when you opened
          it, which slides or pages were on screen for at least 2 seconds, the time on each (no more
          than 5 minutes a page), and whether you reached the end. If you open it signed in to your
          account (through your team, or a pass the owner gave you), your name is shown beside this.
          If you open it without signing in, you are never named: you count only in its totals, by a
          one-way code that cannot be turned back into who you are. If your browser sends Global
          Privacy Control or Do Not Track, you are never named and your time per page is not kept:
          only that the document was opened and whether you reached the end.
        </p>
        <p>
          This is first party: it goes only to our own API, it uses no cookie of its own and no
          third-party service, and it does not follow you to any other site. Your own visits to a
          document you own or edit are never counted. The owner can turn it off for a document at
          any time, which stops it at once. How long an open is kept follows the plan of the
          document&rsquo;s space when you opened it: 7 days on Free and 180 days on Pro, then it is
          deleted. Opens are also deleted with their document when it is deleted.
        </p>
      </>
    ),
  },
  {
    app: 'livedesign.app',
    id: 'livedesign-everything-above',
    title: 'Nothing beyond the above',
    body: (
      <p>
        livedesign&rsquo;s logos and wireframes are stored as described under{' '}
        <a href="#what-the-apps-store">What the apps store</a>, and photos you edit are images you
        upload, handled the same way. It handles your data in no way of its own.
      </p>
    ),
  },
  {
    app: 'liveknowledge.app',
    id: 'liveknowledge-everything-above',
    title: 'Search, Ask and agents',
    body: (
      <p>
        liveknowledge&rsquo;s knowledgebases and their pages are stored as described under{' '}
        <a href="#what-the-apps-store">What the apps store</a>, and each knowledgebase&rsquo;s
        search index is kept in its own storage beside its pages. What Ask, its other AI features
        and a course&rsquo;s marking send, and a knowledgebase&rsquo;s own AI key, are under{' '}
        <a href="#ai-features">AI features</a>. An agent connected through its MCP server sees only
        what the person or token it acts for can open. A knowledgebase published as a public site
        can be read by anyone, and its pages load fonts from Google Fonts.
      </p>
    ),
  },
  {
    app: 'livesites.app',
    id: 'livesites-published-sites',
    title: 'Published sites',
    body: (
      <>
        <p>
          livesites&rsquo;s sites and their pages are stored as described under{' '}
          <a href="#what-the-apps-store">What the apps store</a>, and images you place on them are
          images you upload, handled the same way. A site you publish is on the open web: anyone
          with its address can read it, and search engines can index it.
        </p>
        <ul>
          <li>
            <strong>Visitors to a published site.</strong> A published site sets no cookies (sending
            a form sets one short-lived cookie, below), runs no tracking, and loads its fonts from
            its own address, not a third party. Our servers log an error with the site it happened
            on, never the visitor&rsquo;s address. What a site&rsquo;s owner puts on it from
            elsewhere is covered next.
          </li>
          <li>
            <strong>Counting visits.</strong> As our server sends a page of a published site, it
            adds one to that page&rsquo;s total for the day, and to the total of visits when the
            visitor arrived from outside the site. When their browser says which website they came
            from, we add one to that website&rsquo;s total too, by its name only
            (&ldquo;example.com&rdquo;), never the full link. Those daily totals are all we keep: no
            IP address, cookie, device, location or identifier, and nothing that joins one page
            opened to another, so nobody is followed from page to page. To leave out known bots we
            read the browser&rsquo;s name as the page is asked for, and don&rsquo;t keep it. The
            people who can edit the site see the totals. We keep them for 400 days, and delete them
            when the site is deleted.
          </li>
          <li>
            <strong>YouTube and Vimeo videos on a site.</strong> Nothing is asked of YouTube or
            Vimeo until a visitor presses play; the still picture comes from the site itself. When
            they do, the player loads from YouTube (its youtube-nocookie.com address) or Vimeo,
            which then sees their IP address and may set cookies or use the browser&rsquo;s storage,
            under its own privacy policy. On a free address, play opens the video on YouTube or
            Vimeo in a new tab. A video from a file link is copied to the site and asks nothing of
            anyone else.
          </li>
          <li>
            <strong>Other websites on a site.</strong> A site can show another website inside a
            page, such as a booking page. It loads when a visitor presses its button, unless the
            site&rsquo;s owner set it to load as they get near. That website then sees their IP
            address and may set its own cookies, under its own privacy policy, and what they type
            into it goes to it, not to us. It can&rsquo;t read the page it is on.
          </li>
          <li>
            <strong>Live files on a site.</strong> A site can show a file from another of our apps.
            The person adding it must be allowed to share the file, and we make a view-only link on
            it for that site, which every visitor then uses. Visitors never see its comments or the
            people on it, nor any tab left out. The link stops when the file is deleted or archived,
            or someone presses <strong>Stop Sharing</strong>.
          </li>
          <li>
            <strong>Checking a link.</strong> When someone adds a video or a website, and again each
            time the site is published, our server asks that address for its title, its picture and
            whether it lets other sites show it.
          </li>
          <li>
            <strong>Forms on a site.</strong> A form placed on a site is a liveplanner form: what a
            visitor sends goes into that form&rsquo;s sheet in liveplanner, handled as liveplanner
            handles any form, and is seen by the people who can open the sheet. A Contact
            form&rsquo;s answers go to a plan or to the owner&rsquo;s email, and the site keeps only
            how many it has sent.
          </li>
          <li>
            <strong>Sending a form.</strong> While we check that a person sent it, we keep what a
            visitor wrote for up to 10 minutes, then delete it, or as soon as it is sent. If it
            can&rsquo;t be sent, we show it back to them so they can try again or copy it. One
            cookie, on that page only and gone within 10 minutes, makes sure nobody else can see it.
          </li>
          <li>
            <strong>Reports.</strong> Reporting a site sends the reason, an optional note and, only
            if you give it, an email address for a reply. We keep a report for 90 days with a
            one-way hash of the reporter&rsquo;s network, never their IP address, to count reports
            fairly. The site&rsquo;s owner is not told who reported it.
          </li>
        </ul>
      </>
    ),
  },
  {
    app: 'livepeople.app',
    id: 'livepeople-records-about-people',
    title: 'Records about people',
    body: (
      <>
        <p>
          livepeople keeps what you write about the people you manage or support: catchups and how
          they felt, performance entries, meetings, comments, actions, journeys and reviews. A photo
          you add is kept in the Image Gallery of the space they are in. All of it is stored as
          described under <a href="#what-the-apps-store">What the apps store</a>.
        </p>
        <ul>
          <li>
            <strong>Private until you share.</strong> Only you can open a person you add, until you
            share them or move them to a team. Before either, livepeople says who will be able to
            read every record.
          </li>
          <li>
            <strong>The person is not told.</strong> Picking somebody from a team copies their name
            and email address once. It does not link to their account or let them know. The person
            who keeps the file decides what is kept, and answers for it.
          </li>
          <li>
            <strong>The summary email.</strong> Nothing is emailed to the person unless you switch
            the summary on. It then holds only the actions you agreed and the parts you marked to
            share, never how a catchup felt, a performance entry or a private note.
          </li>
          <li>
            <strong>Where actions go.</strong> You choose for each person: the Inbox of whoever each
            action is for, a plan board, or only the file. Anyone who can open that plan can read an
            action&rsquo;s words, its date and who it is for, never the person&rsquo;s name.
          </li>
          <li>
            <strong>AI reads it only when asked.</strong> When the owner or an editor asks for a
            draft, livepeople sends what is on that form, their records, or both, to the AI the
            space uses, built-in or your own key, without adding the person&rsquo;s name or email.
            Planning a journey sends only what was typed and their job role. Nothing is sent
            otherwise, and people are left out of Ask. An assistant you connect yourself can read
            the people you can open, and what it adds carries its name.
          </li>
          <li>
            <strong>Never counted.</strong> Our anonymous usage counts say that a catchup or review
            was made, never whose it was, how it felt, what it said or how anyone was rated.
          </li>
        </ul>
      </>
    ),
  },
  {
    app: 'livehuddle.app',
    id: 'livehuddle-calls',
    title: 'Talking, cameras and screen sharing',
    body: (
      <>
        <p>
          In a Space you can talk to the people near your character, turn on your camera and share
          your screen. livehuddle&rsquo;s spaces, and everything on their boards, are stored as
          described under <a href="#what-the-apps-store">What the apps store</a>; what you say and
          show in a call is not stored at all.
        </p>
        <ul>
          <li>
            <strong>Only when you choose.</strong> You start muted, and your microphone opens only
            when you first press <strong>Unmute</strong>, your camera only when you turn it on, and
            your screen only when you pick what to share, each after your browser asks your
            permission. While you are muted, your microphone closes on its own when nobody else has
            been on your tab for 15 seconds. Screen sharing sends no sound. A camera or screen you
            turn on outside a call is a preview only you see, and nothing is sent.
          </li>
          <li>
            <strong>Relayed, never recorded.</strong> Your voice, camera and screen travel from your
            browser through Cloudflare&rsquo;s realtime service (Cloudflare Realtime, with its TURN
            relay) to the people who can hear you, never straight to their browsers, so they do not
            see your IP address. Our server sets up each connection but never receives the sound or
            picture, and we do not record, transcribe or keep any of it.
          </li>
          <li>
            <strong>Who hears and sees you.</strong> The people near your character, or in the same
            room, hear you, and see your camera and screen. Speaking from a stage, or once someone
            lets you speak, everyone on the tab hears you; they also see your camera and screen only
            if the stage is set to show cameras. Everyone on your tab can see when you are talking
            (a small level meter above your character, never the sound). Someone with view access
            can listen but never speak or turn on a camera.
          </li>
          <li>
            <strong>Your character.</strong> Where your character walks, the messages it says, its
            status, a raised hand and a knock on a door are sent live to the people in the Space,
            and never stored. A message is never shown to anyone who arrives later. How your
            character looks is kept in your browser.
          </li>
          <li>
            <strong>Music and video in a Space.</strong> A Jukebox plays an audio stream from a link
            an editor set, loaded by your browser from wherever it is hosted (which sees your IP
            address), and only after you have pressed its Play. A Screen&rsquo;s video loads from
            YouTube, Vimeo or Loom, like any embedded video.
          </li>
          <li>
            <strong>Calls from a document.</strong> A call started from a document in another app
            runs in a Space made for it. When the call has ended, that Space goes to its
            host&rsquo;s Trash, where it is removed after 7 days on Free or 30 on Pro like anything
            else. The document&rsquo;s own record of the call is described under{' '}
            <a href="#what-the-apps-store">What the apps store</a>.
          </li>
          <li>
            <strong>Counting.</strong> The anonymous product events count that someone joined a
            call, muted, or turned on a camera or a screen share, never who, for how long, or
            anything said or shown.
          </li>
        </ul>
        <p>livehuddle has no MCP server, so connected AI tools reach it only with an API token.</p>
      </>
    ),
  },
];
