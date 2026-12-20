import { AI_CREDITS_ALLOWANCE } from '@liveworkspace/marketing-site/lib/ai-credits-words';
import {
  lucideArrowUpDown,
  lucideGift,
  lucideGlobe,
  lucideMessagesSquare,
  lucideShapes,
  lucideShare2,
  lucideShieldCheck,
  lucideSparkles,
  lucideUsers,
  lucideZap,
} from '@liveworkspace/icons/lucide';
import { CONTACT_FORM_URL, lucideGlyph, REPO_URL, STATUS_PAGE_URL } from '@livesite/ui';
import type { FaqCategory } from '@liveworkspace/marketing-site/lib/faq';

// The /faq page's content (docs/specs/019-marketing/marketing-site.md "Content pages (FAQ)"): questions grouped
// into categories, each with an icon and a one-line blurb. Pure data, exempt from the line target.
// The shape, and what `a` and `aText` are, is @liveworkspace/marketing-site's lib/faq.ts. faq-content.test.tsx
// renders every JSX answer and fails if its text drifts from `aText`, so the structured data stays a faithful
// image of the page.

const ICON = 18;
// Written out rather than read from @livesite/templates/site: this module ships in the FAQ's client bundle, and the
// site templates are far too heavy for one number. faq-content.test.tsx pins it to SITE_TEMPLATES.length.
export const TEMPLATE_COUNT = 6;
// Start a Site's template groups, pinned to SITE_TEMPLATE_CATEGORIES.length by faq-content.test.tsx the same way.
export const TEMPLATE_CATEGORY_COUNT = 6;

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'getting-started',
    title: 'Getting started',
    blurb: 'What livesite is and how to begin.',
    icon: lucideGlyph(lucideZap, ICON),
    items: [
      {
        q: 'What is livesite?',
        a: 'A free, real-time website builder. Every page of a site sits on one canvas at Desktop, Tablet and Phone side by side, Theme Studio gives it a look of its own, and Publish puts it live at a free address. Your team can build it with you live.',
      },
      {
        q: 'Do I need an account to use livesite?',
        a: (
          <>
            No. Open the editor and start straight away, with no sign-up. Your work saves in your
            browser as you go, and pressing Share puts it online for others to join. Signing in
            (also free, with a liveworkspace account and an emailed code) keeps your sites with you
            across devices, unlocks teams and API tokens, and is needed to publish a site at a
            lasting address, so every published site has an owner. See{' '}
            <a href="/help/getting-started/guest-vs-account/">guest vs account</a>.
          </>
        ),
        aText:
          'No. Open the editor and start straight away, with no sign-up. Your work saves in your browser as you go, and pressing Share puts it online for others to join. Signing in (also free, with a liveworkspace account and an emailed code) keeps your sites with you across devices, unlocks teams and API tokens, and is needed to publish a site at a lasting address, so every published site has an owner. See guest vs account.',
      },
      {
        q: 'How do I start my first site?',
        a: (
          <>
            Press Start a Site and choose where to begin: a blank page, one of {TEMPLATE_COUNT}{' '}
            templates, or a livedesign wireframe whose pages become the site’s. Pick a Theme, and
            its pages open at Desktop, Tablet and Phone. See{' '}
            <a href="/help/getting-started/start-a-site/">start a site</a>.
          </>
        ),
        aText: `Press Start a Site and choose where to begin: a blank page, one of ${TEMPLATE_COUNT} templates, or a livedesign wireframe whose pages become the site’s. Pick a Theme, and its pages open at Desktop, Tablet and Phone. See start a site.`,
      },
      {
        q: 'Does it work on my phone or tablet?',
        a: (
          <>
            It runs in any modern browser, with nothing to install, and you can add it to your home
            screen to open it like an app. A laptop, desktop or tablet gives you the full editor.
            Small phone screens are best for reading, following along and light edits. See{' '}
            <a href="/help/supported-devices/">supported devices</a>.
          </>
        ),
        aText:
          'It runs in any modern browser, with nothing to install, and you can add it to your home screen to open it like an app. A laptop, desktop or tablet gives you the full editor. Small phone screens are best for reading, following along and light edits. See supported devices.',
      },
      {
        q: 'Are there keyboard shortcuts?',
        a: (
          <>
            Plenty. Cmd-Z (or Ctrl-Z) undoes and Cmd-Shift-Z redoes, Cmd-K opens search and
            commands, and single keys pick tools and add elements: V selects, H pans, K is the laser
            pointer, T adds text. The{' '}
            <a href="/help/getting-started/keyboard-essentials/">keyboard essentials</a> guide lists
            the ones worth learning.
          </>
        ),
        aText:
          'Plenty. Cmd-Z (or Ctrl-Z) undoes and Cmd-Shift-Z redoes, Cmd-K opens search and commands, and single keys pick tools and add elements: V selects, H pans, K is the laser pointer, T adds text. The keyboard essentials guide lists the ones worth learning.',
      },
      {
        q: 'Can I use it with a keyboard or a screen reader?',
        a: (
          <>
            Yes. The canvas is a stop in the Tab order: move through its elements and edit them with
            the keyboard, and screen readers announce what is selected. See{' '}
            <a href="/help/getting-started/accessibility/">accessibility</a>.
          </>
        ),
        aText:
          'Yes. The canvas is a stop in the Tab order: move through its elements and edit them with the keyboard, and screen readers announce what is selected. See accessibility.',
      },
      {
        q: 'Is there a dark mode?',
        a: (
          <>
            Yes. Choose Light, Dark or System from the Appearance button, and one choice covers the
            editor and the help centre alike. See <a href="/help/tools/dark-mode/">dark mode</a>.
          </>
        ),
        aText:
          'Yes. Choose Light, Dark or System from the Appearance button, and one choice covers the editor and the help centre alike. See dark mode.',
      },
    ],
  },
  {
    id: 'free-and-open-source',
    title: 'Free and open source',
    blurb: 'Every feature, on the free plan.',
    icon: lucideGlyph(lucideGift, ICON),
    items: [
      {
        q: 'Is it really free?',
        a: 'Yes. Every feature of the editor works on the free plan, with no trial and no card, and a site publishes free at its own livesite.app address. Pro, the one subscription across liveworkspace, adds your own domains and raises a few limits.',
      },
      {
        q: 'Is the code open source?',
        a: (
          <>
            Yes. The whole codebase is MIT-licensed and{' '}
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              public on GitHub
            </a>
            . You can read it, fork it, or contribute.
          </>
        ),
        aText:
          'Yes. The whole codebase is MIT-licensed and public on GitHub. You can read it, fork it, or contribute.',
      },
    ],
  },
  {
    id: 'creating',
    title: 'Creating',
    blurb: 'Site pages, their parts and showing them off.',
    icon: lucideGlyph(lucideShapes, ICON),
    items: [
      {
        q: 'What can I make with it?',
        a: 'Websites: product and launch sites, portfolios, blogs and news, business sites, event sites and docs. A page is made of sections, a hero, your work, text, a gallery, your team or pricing, each laid out at Desktop, Tablet and Phone, and the site publishes as fast static pages.',
      },
      {
        q: 'How many templates and themes are there?',
        a: (
          <>
            {TEMPLATE_COUNT} whole-site templates across {TEMPLATE_CATEGORY_COUNT} kinds of site (a
            business, a product, a portfolio, an event, a blog and a personal site), each with its
            own pages, words and theme. The look is yours in Theme Studio: start from a preset shown
            on your own home page, pair the type, lock the colours you love and Shuffle the rest,
            and a contrast check keeps every word readable. See{' '}
            <a href="/help/site/theme-studio/">Theme Studio</a>.
          </>
        ),
        aText: `${TEMPLATE_COUNT} whole-site templates across ${TEMPLATE_CATEGORY_COUNT} kinds of site (a business, a product, a portfolio, an event, a blog and a personal site), each with its own pages, words and theme. The look is yours in Theme Studio: start from a preset shown on your own home page, pair the type, lock the colours you love and Shuffle the rest, and a contrast check keeps every word readable. See Theme Studio.`,
      },
      {
        q: 'Can I walk people through a site?',
        a: (
          <>
            Yes. Share your screen, or the site itself, and point with the laser: a glowing trail
            everyone in the site can see. Spotlight dims the page round your cursor so one thing
            stands out, Zen mode hides the toolbars and panels, and a teammate can follow your view
            as you move. See <a href="/help/selection-modes/laser/">the laser</a>.
          </>
        ),
        aText:
          'Yes. Share your screen, or the site itself, and point with the laser: a glowing trail everyone in the site can see. Spotlight dims the page round your cursor so one thing stands out, Zen mode hides the toolbars and panels, and a teammate can follow your view as you move. See the laser.',
      },
      {
        q: 'Can I lay out every page of a site?',
        a: (
          <>
            Yes. Each page is a route, such as /menu or /journal/*, in the Pages sidebar&rsquo;s
            site map, drawn at Desktop 1440, Tablet 834 or Phone 402 with a switch between them.
            Edit at any of the three and the others follow; a style set at a smaller breakpoint
            stays there, marked with a dot, until you clear it. See{' '}
            <a href="/help/site/pages-and-routes/">pages and routes</a> and{' '}
            <a href="/help/site/breakpoints-and-overrides/">breakpoints and overrides</a>.
          </>
        ),
        aText:
          'Yes. Each page is a route, such as /menu or /journal/*, in the Pages sidebar’s site map, drawn at Desktop 1440, Tablet 834 or Phone 402 with a switch between them. Edit at any of the three and the others follow; a style set at a smaller breakpoint stays there, marked with a dot, until you clear it. See pages and routes and breakpoints and overrides.',
      },
      {
        q: 'Can I fill a site from my other apps?',
        a: (
          <>
            Yes. Connect livedocuments articles as a blog or news, a liveknowledge knowledgebase as
            the site’s docs, a liveplanner form whose answers land in its sheet, or a livedesign
            design. Change the source and the published site follows. See{' '}
            <a href="/help/site/connected-content/">connected content</a>.
          </>
        ),
        aText:
          'Yes. Connect livedocuments articles as a blog or news, a liveknowledge knowledgebase as the site’s docs, a liveplanner form whose answers land in its sheet, or a livedesign design. Change the source and the published site follows. See connected content.',
      },
      {
        q: 'Can I organise a big site?',
        a: 'Yes. A site holds as many tabs as you need, which you can group into folders, and a Contents sidebar lists every page with a picture of it. Your sites live in nested folders in the Explorer, shown as a list, as cards or as a sortable Details table, with search and filters to find them again. Drag a site onto a folder to file it.',
      },
      {
        q: 'Can I add pictures?',
        a: (
          <>
            Yes. Upload an image once and reuse it from your gallery, or search Openverse for an
            openly licensed photo or illustration without leaving the editor. See{' '}
            <a href="/help/palette/tools/images/">images</a>.
          </>
        ),
        aText:
          'Yes. Upload an image once and reuse it from your gallery, or search Openverse for an openly licensed photo or illustration without leaving the editor. See images.',
      },
      {
        q: 'Can I show data, like a chart?',
        a: (
          <>
            Yes. Add a table and paste cells straight in from a spreadsheet, or place a pie, bar or
            line chart, a progress bar, a rating or a timeline on a page. Link a chart to a
            liveplanner plan and it keeps in step as the plan changes. See{' '}
            <a href="/help/palette/tools/data-elements/">data elements</a> and{' '}
            <a href="/help/palette/tools/data-elements/live-data/">live data</a>.
          </>
        ),
        aText:
          'Yes. Add a table and paste cells straight in from a spreadsheet, or place a pie, bar or line chart, a progress bar, a rating or a timeline on a page. Link a chart to a liveplanner plan and it keeps in step as the plan changes. See data elements and live data.',
      },
      {
        q: 'Can I undo a mistake?',
        a: 'Yes. Press Cmd-Z (or Ctrl-Z) to step back your recent edits and Cmd-Shift-Z to bring one back; the buttons also sit in the bottom-right corner. Undo is personal, so it rewinds your own changes, not a teammate’s; if you both changed the same element, it puts that element back as you had it.',
      },
      {
        q: 'What if I delete something by accident?',
        a: 'Deleted sites wait in the Trash for 7 days on Free or 30 on Pro before they are removed for good, so you can restore them from the Trash in the Explorer. Team sites go to their team’s Trash.',
      },
    ],
  },
  {
    id: 'publishing',
    title: 'Publishing',
    blurb: 'Your site live, at its own address.',
    icon: lucideGlyph(lucideGlobe, ICON),
    items: [
      {
        q: 'How do I publish my site?',
        a: (
          <>
            Press Publish. The panel shows it building, checking and publishing, and the site goes
            live at its own free address on livesite.app, over HTTPS. Publish again whenever you
            change it, or Unpublish to take it down. See{' '}
            <a href="/help/publishing/publish-your-site/">publish your site</a>.
          </>
        ),
        aText:
          'Press Publish. The panel shows it building, checking and publishing, and the site goes live at its own free address on livesite.app, over HTTPS. Publish again whenever you change it, or Unpublish to take it down. See publish your site.',
      },
      {
        q: 'Can I use my own domain?',
        a: (
          <>
            Yes, with Pro. Add the domain in the Publish panel, which shows the DNS record to add at
            your registrar. Once it points at livesite the site goes live there, with HTTPS set up
            for you, and a wrong record is explained in plain words. See{' '}
            <a href="/help/publishing/custom-domains/">custom domains</a>.
          </>
        ),
        aText:
          'Yes, with Pro. Add the domain in the Publish panel, which shows the DNS record to add at your registrar. Once it points at livesite the site goes live there, with HTTPS set up for you, and a wrong record is explained in plain words. See custom domains.',
      },
      {
        q: 'How fast are published sites?',
        a: (
          <>
            Fast by default. A published site is plain static pages served from Cloudflare, with
            none of the editor’s code in them, and the speed checks show every page’s weight and its
            Core Web Vitals. See <a href="/help/publishing/speed/">speed</a>.
          </>
        ),
        aText:
          'Fast by default. A published site is plain static pages served from Cloudflare, with none of the editor’s code in them, and the speed checks show every page’s weight and its Core Web Vitals. See speed.',
      },
      {
        q: 'Will search engines find my site?',
        a: (
          <>
            Every page has its own title and description, the site has a sitemap, and each page has
            a social card, so a shared link shows what it is. See{' '}
            <a href="/help/publishing/seo/">SEO</a>.
          </>
        ),
        aText:
          'Every page has its own title and description, the site has a sitemap, and each page has a social card, so a shared link shows what it is. See SEO.',
      },
      {
        q: 'What if a published site breaks the rules?',
        a: (
          <>
            Every published site carries a Report link. Reports reach our moderation, and a site
            that breaks the Terms of Use is taken down. See{' '}
            <a href="/help/publishing/reporting-a-site/">reporting a site</a>.
          </>
        ),
        aText:
          'Every published site carries a Report link. Reports reach our moderation, and a site that breaks the Terms of Use is taken down. See reporting a site.',
      },
    ],
  },
  {
    id: 'working-together',
    title: 'Working together',
    blurb: 'Real-time collaboration and teams.',
    icon: lucideGlyph(lucideUsers, ICON),
    items: [
      {
        q: 'Can I work with my team in real time?',
        a: 'Yes, that is the point. Share a link and teammates join the same site in real time, with live cursors, selection rings, presence on each tab, comments and a laser pointer. If you have not signed in, a new site starts in your browser, and the first Share syncs it in one step.',
      },
      {
        q: 'What happens if two people edit the same thing at once?',
        a: 'Every change shows up for everyone live. Edits to different elements merge cleanly. If two people change the same element at the same moment, the most recent change is the one that sticks.',
      },
      {
        q: 'Can I leave comments and assign follow-ups?',
        a: 'Yes. Comment on anything on a page, reply in threads or react with an emoji, then resolve them when they are done. You can also attach an action and assign it to a teammate, so the follow-ups stay with the site instead of getting lost.',
      },
      {
        q: 'Can I set up a team with shared sites?',
        a: 'Yes, once you sign in. Create a team from the Explorer, invite people by email or a join link, and everyone gets a shared folder of sites. Teams have Admin and Member roles: admins manage people and roles from the team’s page, with an Audit Log of what changed, and everyone else just gets to work.',
      },
      {
        q: 'Can I follow what someone else is looking at?',
        a: (
          <>
            Yes. Open Collaborators from the avatars on the tab bar and press Follow beside a
            teammate: your view goes wherever theirs goes, until you move away yourself. See{' '}
            <a href="/help/canvas/follow-along/">following along</a>.
          </>
        ),
        aText:
          'Yes. Open Collaborators from the avatars on the tab bar and press Follow beside a teammate: your view goes wherever theirs goes, until you move away yourself. See following along.',
      },
      {
        q: 'Can I stop a finished tab being changed?',
        a: (
          <>
            Yes. Lock it from the tab’s menu and every page on it becomes read-only until someone
            unlocks it, with a padlock beside its name. You can also lock single elements or whole
            layers. See <a href="/help/tabs/locking-tabs/">locking a tab</a>.
          </>
        ),
        aText:
          'Yes. Lock it from the tab’s menu and every page on it becomes read-only until someone unlocks it, with a padlock beside its name. You can also lock single elements or whole layers. See locking a tab.',
      },
      {
        q: 'Does it work with my other liveworkspace apps?',
        a: (
          <>
            Yes. Connect a plan, a canvas, a Space or a file from livedocuments as a tab of the
            site, or embed one live on a page. Send a review comment or a sticky to a liveplanner
            plan as a card, and press Call to start a livehuddle video call about the site. See{' '}
            <a href="/help/tabs/connected-files/">connected files</a>,{' '}
            <a href="/help/collaboration/send-to-plan/">Send to Plan</a> and{' '}
            <a href="/help/collaboration/start-a-call/">Start a Call Here</a>.
          </>
        ),
        aText:
          'Yes. Connect a plan, a canvas, a Space or a file from livedocuments as a tab of the site, or embed one live on a page. Send a review comment or a sticky to a liveplanner plan as a card, and press Call to start a livehuddle video call about the site. See connected files, Send to Plan and Start a Call Here.',
      },
      {
        q: 'Can routine steps happen on their own?',
        a: (
          <>
            Yes. Automations give a site rules that run on our servers, even with nobody in it: post
            feedback to Slack or Microsoft Teams, take a snapshot every Friday, or make a card in a
            liveplanner plan when something happens. Start from a ready-made rule or describe one in
            your own words. See <a href="/help/tools/automations/">automations</a>.
          </>
        ),
        aText:
          'Yes. Automations give a site rules that run on our servers, even with nobody in it: post feedback to Slack or Microsoft Teams, take a snapshot every Friday, or make a card in a liveplanner plan when something happens. Start from a ready-made rule or describe one in your own words. See automations.',
      },
      {
        q: 'How do I keep up with what changed?',
        a: (
          <>
            Your Inbox gathers the actions and comment threads waiting on you across every site,
            Home lists what was shared with you recently, and History in Tools says who changed it
            and when. Once you sign in, emails and notifications on your phone can tell you too, and
            you choose which in Settings. See <a href="/help/explorer/activity/">the Inbox</a>.
          </>
        ),
        aText:
          'Your Inbox gathers the actions and comment threads waiting on you across every site, Home lists what was shared with you recently, and History in Tools says who changed it and when. Once you sign in, emails and notifications on your phone can tell you too, and you choose which in Settings. See the Inbox.',
      },
    ],
  },
  {
    id: 'sharing',
    title: 'Sharing and embedding',
    blurb: 'Links, passwords and embeds.',
    icon: lucideGlyph(lucideShare2, ICON),
    items: [
      {
        q: 'How do share links work?',
        a: 'From a site you own, issue a pass with a role: Editor (edits with you), Participant (adds stickies, text and pictures but cannot reshape the pages) or Viewer (watches only). Anyone with the link can join in that role. Give a pass an expiry of a week, a month or six months so it stops working on its own, or revoke it at any time and it stops working immediately.',
      },
      {
        q: 'Can I password-protect a site?',
        a: 'Yes. Add a password in the Share dialog and every link to that site asks for it before opening.',
      },
      {
        q: 'Can I share just one tab?',
        a: (
          <>
            Yes. When a site has more than one tab, the Share dialog lets a link open a single tab,
            in any role, and the rest of the site stays private. See{' '}
            <a href="/help/collaboration/sharing/one-tab/">sharing one tab</a>.
          </>
        ),
        aText:
          'Yes. When a site has more than one tab, the Share dialog lets a link open a single tab, in any role, and the rest of the site stays private. See sharing one tab.',
      },
      {
        q: 'Can I embed a site in my docs or wiki?',
        a: 'Yes. Any share link can be embedded as a live-updating iframe: an Editor pass embeds an editable site, and a Viewer or Participant pass a read-only one. Copy the snippet from the Share dialog and paste it into Notion, Confluence, a wiki or any page that allows iframes; it always shows the current state of the pages.',
      },
      {
        q: 'Can I show a page where iframes are blocked, like a README?',
        a: (
          <>
            Yes. A live image is a plain image URL that follows your site, redrawn after each save,
            so a GitHub README or a doc always shows the current version. See{' '}
            <a href="/help/collaboration/sharing/live-image/">live images</a>.
          </>
        ),
        aText:
          'Yes. A live image is a plain image URL that follows your site, redrawn after each save, so a GitHub README or a doc always shows the current version. See live images.',
      },
    ],
  },
  {
    id: 'ai-and-integrations',
    title: 'AI, API and MCP',
    blurb: 'Connect your assistant and your scripts.',
    icon: lucideGlyph(lucideSparkles, ICON),
    items: [
      {
        q: 'Can I connect my own AI assistant, like Claude?',
        a: (
          <>
            Yes. Connect a compatible AI tool to liveworkspace&apos;s MCP server at
            mcp.liveworkspace.app, one connection for every liveworkspace app. After a one-time
            authorisation, it can find, read, create and edit the sites in your account, including
            laying out their pages. Its changes appear live for anyone on the tab, outlined so you
            can see them and undo them. <a href="/ai">Build with AI</a> walks you through connecting
            Claude, ChatGPT, Cursor and more.
          </>
        ),
        aText:
          "Yes. Connect a compatible AI tool to liveworkspace's MCP server at mcp.liveworkspace.app, one connection for every liveworkspace app. After a one-time authorisation, it can find, read, create and edit the sites in your account, including laying out their pages. Its changes appear live for anyone on the tab, outlined so you can see them and undo them. Build with AI walks you through connecting Claude, ChatGPT, Cursor and more.",
      },
      {
        q: 'Can AI answer questions about my site?',
        a: (
          <>
            Yes. Once you sign in, open Ask AI in Tools and ask in plain words, such as what the
            sign-up flow asks for. It answers from the words on the site’s pages and names where
            each answer came from, one press away. It runs on built-in AI within{' '}
            {AI_CREDITS_ALLOWANCE}, or on your own AI key. See{' '}
            <a href="/help/privacy-and-security/data-privacy/#ai-features">AI features</a>.
          </>
        ),
        aText:
          'Yes. Once you sign in, open Ask AI in Tools and ask in plain words, such as what the sign-up flow asks for. It answers from the words on the site’s pages and names where each answer came from, one press away. It runs on built-in AI within ' +
          AI_CREDITS_ALLOWANCE +
          ', or on your own AI key. See AI features.',
      },
      {
        q: 'Is there an API?',
        a: (
          <>
            Yes. Once you sign in, create an API token and call the REST API to read and manage your
            sites from scripts, CI or anything that can send a header. See the{' '}
            <a href="/help/developers/api-overview/">API overview</a>.
          </>
        ),
        aText:
          'Yes. Once you sign in, create an API token and call the REST API to read and manage your sites from scripts, CI or anything that can send a header. See the API overview.',
      },
      {
        q: 'Is there a command-line tool?',
        a: 'Yes. Install it from npm as liveworkspace, which gives you the livesite command (or run it with npx). It signs in through your browser and can read, edit, create, share and export sites from your terminal, which makes it handy for scripts and coding agents.',
      },
    ],
  },
  {
    id: 'import-export',
    title: 'Import and export',
    blurb: 'Bring work in, take it anywhere.',
    icon: lucideGlyph(lucideArrowUpDown, ICON),
    items: [
      {
        q: 'Can I export my work?',
        a: 'Yes. Export pages as PNG, SVG or one print-ready PDF, and any tab as a portable JSON file to import back with full fidelity. Hidden layers stay out of image exports unless you switch them on.',
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy and your data',
    blurb: 'What we keep, and what we never do.',
    icon: lucideGlyph(lucideShieldCheck, ICON),
    items: [
      {
        q: 'Where is my data stored, and do you track me?',
        a: (
          <>
            Sites saved to your account are stored in our database on Cloudflare, and sites kept
            Offline stay in your browser. There are no tracking pixels, no advertising and no
            third-party analytics. We do record anonymous, first-party usage (which features get
            used, never your content or name) and show it openly on our{' '}
            <a href="/telemetry">telemetry page</a>. See the{' '}
            <a href="https://www.liveworkspace.app/privacy">privacy policy</a> for the details.
          </>
        ),
        aText:
          'Sites saved to your account are stored in our database on Cloudflare, and sites kept Offline stay in your browser. There are no tracking pixels, no advertising and no third-party analytics. We do record anonymous, first-party usage (which features get used, never your content or name) and show it openly on our telemetry page. See the privacy policy for the details.',
      },
      {
        q: 'Can I keep a site off your servers entirely?',
        a: (
          <>
            Yes. Offline Mode saves a site only in your browser, never on our servers. Until you
            sign in, new sites start that way; after, you can choose it when you create one. Either
            way you can switch later. See{' '}
            <a href="/help/privacy-and-security/offline-mode/">Offline Mode</a>.
          </>
        ),
        aText:
          'Yes. Offline Mode saves a site only in your browser, never on our servers. Until you sign in, new sites start that way; after, you can choose it when you create one. Either way you can switch later. See Offline Mode.',
      },
      {
        q: 'What happens to my sites if I clear my browser data?',
        a: (
          <>
            A site kept only in your browser goes with it, so share it or sign in first. Share syncs
            a site online in one step, and once you are signed in Sync Site moves it into your
            account. Sites saved to your account are never touched. See{' '}
            <a href="/help/privacy-and-security/offline-mode/">Offline Mode</a>.
          </>
        ),
        aText:
          'A site kept only in your browser goes with it, so share it or sign in first. Share syncs a site online in one step, and once you are signed in Sync Site moves it into your account. Sites saved to your account are never touched. See Offline Mode.',
      },
      {
        q: 'Is my work saved automatically?',
        a: 'Yes. Every change saves on its own, with a status that shows saving, saved or a problem. Close the tab and reload, and your site comes back exactly as you left it.',
      },
      {
        q: 'How do I delete my data or account?',
        a: (
          <>
            Delete any site you own at any time, and delete your account and everything in it
            yourself from your account settings. See{' '}
            <a href="/help/account-and-data/deleting-your-data/">deleting your data</a>.
          </>
        ),
        aText:
          'Delete any site you own at any time, and delete your account and everything in it yourself from your account settings. See deleting your data.',
      },
    ],
  },
  {
    id: 'support',
    title: 'Help and support',
    blurb: 'When something is not right.',
    icon: lucideGlyph(lucideMessagesSquare, ICON),
    items: [
      {
        q: 'A site will not load. What can I do?',
        a: (
          <>
            Try reloading first. If it still will not open, the editor offers to repair this
            browser’s saved state without touching your sites. The{' '}
            <a href="/help/troubleshooting/design-not-loading/">troubleshooting guide</a> walks
            through every step.
          </>
        ),
        aText:
          'Try reloading first. If it still will not open, the editor offers to repair this browser’s saved state without touching your sites. The troubleshooting guide walks through every step.',
      },
      {
        q: 'Is livesite up right now?',
        a: (
          <>
            The <a href={STATUS_PAGE_URL}>liveworkspace status page</a> checks each of
            livesite&rsquo;s services from your browser while you watch, and from Cloudflare every
            hour, with 90 days of livesite&rsquo;s history and any recent incidents, beside the
            services every app shares.
          </>
        ),
        aText:
          'The liveworkspace status page checks each of livesite’s services from your browser while you watch, and from Cloudflare every hour, with 90 days of livesite’s history and any recent incidents, beside the services every app shares.',
      },
      {
        q: 'Who makes livesite?',
        a: (
          <>
            It is built in the open by{' '}
            <a href="https://github.com/tommcclean" target="_blank" rel="noopener noreferrer">
              Tom McClean
            </a>{' '}
            and{' '}
            <a href="https://github.com/webbertakken" target="_blank" rel="noopener noreferrer">
              Webber
            </a>
            , with contributions welcome on GitHub.
          </>
        ),
        aText:
          'It is built in the open by Tom McClean and Webber, with contributions welcome on GitHub.',
      },
      {
        q: 'How do I get in touch?',
        a: (
          <>
            Use the <a href="/help/contact/">contact page</a>, or send us a message through the{' '}
            <a href={CONTACT_FORM_URL} target="_blank" rel="noopener noreferrer">
              contact form
            </a>
            . Bug reports and ideas are welcome on GitHub too.
          </>
        ),
        aText:
          'Use the contact page, or send us a message through the contact form. Bug reports and ideas are welcome on GitHub too.',
      },
    ],
  },
];
