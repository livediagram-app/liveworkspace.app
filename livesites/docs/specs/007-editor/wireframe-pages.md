> **Not in livesites's editor.** A site is drawn in its own frame ([Site editor](../004-interface-design/site-editor.md)), so the editor has no wireframe pages, Prototype or Inspect. The page kind stays in the stored model, for the api, the agents' tools and the exports. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Wireframe pages

A **wireframe page** is the fifth kind of page in Pages mode ([Pages](pages-mode.md) "Page kinds"):
a screen to wireframe on, framed by the **device** it is for. Choosing a device (a phone, a tablet,
a laptop, a desktop monitor, a browser window or a watch) makes the page that device: its sheet is
the device drawn front on, at its real size, and what is on the page lives on its **screen**.
Everything [Pages](pages-mode.md) says of a page applies to a wireframe page except
where this spec says otherwise.

## Domain language

| Term               | Means                                                                                                                                                                                               |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **wireframe page** | A page of kind `wireframe` (`Page.kind`).                                                                                                                                                           |
| **device**         | What the page is framed as (`Page.device`, a `WireframeDeviceId`): one of the devices below. Absent on a wireframe page is the **iPhone**.                                                          |
| **device class**   | A device's family: **phone**, **tablet**, **computer** or **watch**. Layouts and the content gutter follow it.                                                                                      |
| **device frame**   | The device drawn round the screen: its body, bezel, camera, buttons, a laptop's base, a monitor's stand, a browser's toolbar. A view of the page, never elements.                                   |
| **screen**         | The device's display: the rectangle (rounded as the device's is) the page's content lives on, painted with the page's background.                                                                   |
| **system bars**    | The status bar across the top of a phone, tablet or watch screen (the time, signal, Wi-Fi and battery) and the home indicator across its foot. Drawn over the content, as a real screen draws them. |
| **safe area**      | The screen less its system bars (while shown) and the device class's **gutter**: what layouts fill and what snapping offers as the page's margin.                                                   |
| **frame look**     | How the device frame is drawn (`Page.frameLook`): **Theme** (absent: in the tab theme's colours), **Dark**, **Light** or **Outline** (a line drawing, no fill, for a low-fidelity look).            |
| **screen link**    | An element's link to another page of its tab (`ElementLink` kind `page`).                                                                                                                           |
| **back link**      | An element's link back to the screen shown before (`ElementLink` kind `back`), as a phone's back button does.                                                                                       |
| **transition**     | How a screen link or back link changes screens (`transition`): **Instant** (absent), **Slide** or **Dissolve**.                                                                                     |

## The devices

Every size is the device's screen in CSS px (its logical resolution), so a wireframe is drawn at
the size the screen shows it. The device frame adds its own bezel round it.

| Device             | Id               | Class    | Screen (portrait)             | Turns | Frame                                                                                                                                                                                         |
| ------------------ | ---------------- | -------- | ----------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **iPhone**         | `iphone`         | phone    | 393 x 852                     | Yes   | Thin even bezel, deep round corners, the Dynamic Island, side buttons.                                                                                                                        |
| **iPhone Duo**     | `iphone-duo`     | phone    | 626 x 890 (opened: 890 x 626) | Yes   | Apple's book-style foldable, opened: one inner screen, a faint crease down the fold, hinge notches at the frame's edges, its camera under the display (no island). Held landscape by default. |
| **Android Phone**  | `android`        | phone    | 412 x 915                     | Yes   | Thin bezel, gentler corners, a punch-hole camera, side buttons.                                                                                                                               |
| **iPad**           | `ipad`           | tablet   | 820 x 1180                    | Yes   | An even bezel with the camera in it, rounded corners.                                                                                                                                         |
| **Android Tablet** | `android-tablet` | tablet   | 800 x 1280                    | Yes   | A wider bezel with the camera in it.                                                                                                                                                          |
| **Laptop**         | `laptop`         | computer | 1440 x 900                    | No    | A lid with a camera in its top bezel, on a base wider than the lid.                                                                                                                           |
| **Desktop**        | `desktop`        | computer | 1920 x 1080                   | No    | A monitor with a chin, on a neck and foot.                                                                                                                                                    |
| **Browser**        | `browser`        | computer | 1440 x 900                    | No    | A browser window: traffic lights, back and forward, the address bar, a menu.                                                                                                                  |
| **Watch**          | `watch`          | watch    | 198 x 242                     | No    | A rounded case with its crown, the band's ends above and below.                                                                                                                               |

The **page size** of a wireframe page is its device: the page's rect is the whole device frame,
the screen inset within it. A turned phone or tablet is landscape: the screen's sides swap and the
frame turns with it (the iPhone's Dynamic Island and the Android camera then sit at the left).

- The page label reads `<name or Page n> · <device> · Wireframe` (`iPhone`, `iPad · Landscape`).
- A stored wireframe page with no device, or one this build does not know, is read as the iPhone;
  a `frameLook` it does not know as Theme; an orientation on a device that does not turn as portrait.
- **Frame looks**: **Theme** draws the device in the tab theme's colours (its element stroke as the
  device's edge, the bezel that colour near black, buttons and stands it darkened, a browser's
  toolbar the canvas washed with it and its address field the element fill), so a frame changes with
  the theme; **Dark** is graphite, **Light** silver with white bezels, **Outline** lines in slate.
  The device tiles draw each device in the page's look.
- **The finish**: under a hand-drawn finish ([Finish](../008-canvas/finish.md): **Sketch**, **Marker**)
  the frame is drawn by hand too, as a line drawing in the look's ink (the theme's colour for Theme,
  graphite for Dark, grey for Light and Outline): Sketch's doubled pencil strokes, Marker's felt-tip.
  Flexible and Professional draw it as above. The screen, its content's clip and the system bars
  stay as they are.
- **The device is the page's for good**: chosen as the page is added (Choose a Device, or the + that
  adds another like the last), never changed afterwards; a different device is a new page.
- **Re-fitting**: turning it, or turning its system bars on or off, keeps the content and re-fits it
  into the new safe area as a change of page size does ([Pages](pages-mode.md) "Sizes"): content that still fits
  stays its size, centred; content that does not is scaled down as one.
- Laying loose content out into pages never makes a wireframe page.

## The screen

- **Background**: the page's background paints the screen alone: the Background swatches,
  gradients, patterns (a **Grid** pattern reads as a layout grid), pictures and the
  **Animated** backgrounds ([Pages](pages-mode.md) "Animated backgrounds"), moving inside the screen
  and still as it opens in an export. The plain paper is white (the dark canvas theme's sheet colour in the dark editor).
- **Clipping**: what is on the page is cut off at the screen's edge and its rounded corners, never
  drawn over the bezel; a press on the bezel is a press on the canvas.
- **System bars** (phones, tablets, the watch): on by default. The status bar shows **9:41** (the
  watch **10:09**), signal, Wi-Fi and battery (the watch the time alone), in ink that reads on the
  screen's background (white on a dark one). The home indicator is a short rounded bar centred at
  the screen's foot. A phone turned landscape shows no status bar (as phones hide it) but keeps
  the home indicator. **System Bars** (the Frame popover) turns them off on that page.
- **Browser toolbar**: a browser page's toolbar is part of the frame, above the screen: the traffic
  lights, back and forward, a reload, the address field (a lock and the page's address) and a
  menu. The address is `example.com` on an unnamed page and `example.com/<the page's name, in lower
case with dashes>` on a named one, so naming the page names the screen (at most 40
  characters of it, never ending in a dash).
- **Safe area**: the screen less the shown system bars, then a gutter each side: phone 16 px, tablet
  24, computer 32, watch 12. Snapping offers the screen's edges and centre lines in place of the
  sheet's, and the safe area in place of the margin.

## Choosing the device

- **More screens**: a wireframe tab holds only wireframe pages ([Pages](pages-mode.md) "One kind a
  tab"), of any devices. The **+** after the last page adds another screen like the last; the button
  under it, **Add a Screen of Another Device**, opens **Choose a Device** as a list, a row per device
  under its family, and adds a screen in the device pressed ([Pages](pages-mode.md) "A screen of
  another device"). Contents' footer offers the same pair.
- A new wireframe page takes the device and frame look of the page it is like (the +), or of the last
  wireframe page when the device was just chosen (its device the one chosen); on the plain paper, with
  its system bars shown.
- **Beside the cog**: a wireframe page's title bar holds, for someone who may edit it, a **Frame**
  button (the device's glyph, and on a desktop the word **Frame** beside it; its accessible name and
  tooltip say the device too, **Frame: iPhone**) opening the **Frame popover** anchored to it. On a
  phone it is the **Frame** row of the page's Appearance ([Pages](pages-mode.md) "On a phone"):
  - **Device**: the page's device, its miniature, name and screen size, shown, not changed.
  - **Orientation**: **Portrait** / **Landscape**, while the device turns.
  - **Look**: the frame's look, **Theme**, **Dark**, **Light**, **Outline**.
  - **System Bars**: a switch, while the device has them ("The status bar and home indicator").

  Each choice is one undoable page edit, synced to everyone. The page's **Layouts** and
  **Background** sit beside it in its title bar ([Pages](pages-mode.md) "Beside the cog"). The Layouts popover offers no **Change
  Theme** on a wireframe page (its screens are drawn in wireframe greys), and a wireframe page never
  shows the in-page **Start From a Layout** card: its screen stays clear, its layouts are the
  button's.

- **The label** above the page names it and its device (`iPhone · Wireframe`), never "Page n": the
  page navigator under the page says which it is.
- **Framing**: going to a wireframe page fits the whole device to the screen, zooming in past 100%
  (up to 250%) where it is small, so a watch fills the view as a phone does.

- **The page panel**: a wireframe page's panel holds **Device** (the same sections as the Frame popover),
  its one tab; its Background and Layouts are beside its cog.

## Wireframe layouts

A wireframe page's Layouts are the **wireframe layouts**: whole screens built for the page's safe
area, in the tab's theme, from ordinary elements (text, shapes, icons, cards, the checklist), so
every part is editable. Each phone, tablet and computer layout is **responsive**: built for the
device class it lands on, a single column on a phone, a wider arrangement (sidebars, columns, a
hero beside its picture) on a tablet or computer. A watch has its own nine. Forty screens in nine
categories, and the watch's:

- **Start**: **Onboarding** (a picture, a headline, a line, progress dots and Continue), **Sign In**
  (email and password, Sign In and Continue with Google; a computer splits it beside a picture),
  **Sign Up** (name, email, password and the terms; a quote panel beside it on a computer), **Verify
  Code** (a six-digit code, one box being typed), **Permissions** (what the app may use, a switch
  each), **Empty State** (an icon in a disc, a headline, a line and one button).
- **Browse**: **Home Feed** (a search, filter chips and cards of picture and text; a computer a grid
  of cards), **Search Results** (a search, a count and result rows), **Article** (a title, its author,
  a picture and the story; a computer adds More Stories), **Places** (a map with pins and the chosen
  place's card; a computer a list beside the map).
- **Shop**: **Shop Grid** (products in a grid; a computer category and price filters beside),
  **Product Detail** (a picture, a name, a price, sizes and Add to Cart), **Cart** (items with
  steppers, a promo code and the total; a summary column on a computer), **Checkout** (delivery and
  payment fields, a summary and Pay), **Order Tracking** (an order's steps from placed to delivered;
  a map and the item beside on a computer).
- **Social**: **Profile** (an avatar, a name, three stats and a grid of pictures), **Post** (a back arrow and a photo
  post, its reactions and comments; the comments beside the picture on a computer), **Stories Feed**
  (a row of stories over the feed; suggestions beside on a computer), **New Post** (writing a post
  with photos and tools; a dialog over the dimmed screen on a computer), **Chat** (a back arrow, a conversation and
  a message field; the conversations beside on a computer, under a back arrow), **Notifications** (today's and earlier
  activity, unread marked).
- **Work**: **Dashboard** (four figures, a chart and a list), **Kanban Board** (columns of task
  cards; one column at a time behind chips on a phone), **Task List** (today's tasks to tick off),
  **Calendar** (the month with the day's events; the day's hours beside on a computer), **Inbox** (a
  mail list; folders, the list and the message open on a computer), **Data Table** (a search,
  filters and a table of orders).
- **Media**: **Music Player** (album art, a scrubber and the controls; a library, the tracks and a
  player bar on a computer), **Video Player** (a video, its channel and Up Next), **Podcast** (a
  show's art and its episodes), **Photo Gallery** (a grid of pictures under filters; a masonry on a
  computer).
- **Account**: **Settings** (grouped rows of switches and choices), **Edit Profile** (a photo and the
  profile's fields), **Help Center** (a search, topics and common questions, one opened).
- **Marketing**: **Landing Page** (a nav, a hero with two buttons and a picture, three features),
  **Pricing** (three plans, the middle one Popular), **Team** (the people behind the product), **Contact**
  (a message form; the contact details beside on a computer), **Blog** (a featured post over the
  latest).
- **Travel**: **Flight Search** (where, when and the flights that fit), **Boarding Pass** (the
  route, passenger, seat, gate and a barcode), **Ride** (a route on a map and the rides to choose).
- **Watch** (on a watch alone): **Glance**, **List**, **Workout**, **Now Playing**, **Weather**,
  **Timer** (a countdown ring and its controls), **Heart Rate** (the rate now and the last hour's
  bars), **Up Next** (the day's next events), **Notification**.

**How a screen fits its device.** A phone takes the single column, a tablet or computer the wider
arrangement; the **iPhone Duo** opened is one wide screen, so it takes the wider arrangement. A wide
screen shorter than 600 px (a phone turned landscape) is laid out as if 600 tall and scaled down to
it, by no more than 72%, so its type stays readable; a tall one (a tablet upright) takes the phone
column where that suits it (centred, at most 560 wide, for Onboarding, Sign In, Empty State and
Product Detail; across the width for Notifications, Calendar, Inbox and the Music Player). The top
navigation drops the links that would meet its buttons, and a dashboard's Recent Orders shows only
with room for its rows. Charts carry their own sample data in wireframe greys, with no legend.
Every word reads at 4.5:1 or more on what it sits on: the muted grey is a slate that reads at
4.5:1 on the soft grey of a table's header and a chat bubble, and the calendar's today is a labelled
disc, its number white on the ink. On the dark paper of the dark editor the words straight on the
sheet keep that contrast ([Light and dark](../011-theme/light-and-dark.md#what-a-viewer-sees),
"Words on the plain paper keep the contrast they were made with").
Whatever still does not fit the safe area is scaled down as one. A watch keeps 12 px from the
face's sides and 24 px above its rounded foot.

Placeholder text is believable but generic (**Your App**, **Welcome Back**, **Product Name**,
**$49.00**). Pictures are image placeholders (an empty image, its frame shown), never stock.
A tile is the layout as it lands, drawn by the export renderer on the page's screen.

## Templates

- **Blank wireframes**, one empty wireframe page in a device, its kind already chosen: **Blank Phone
  Wireframe** (iPhone), **Blank Tablet Wireframe** (iPad), **Blank Website Wireframe** (Browser),
  **Blank Laptop Wireframe** and **Blank Watch Wireframe**.
- **Flows**, a row of wireframe pages, each named for its screen and laid out from a wireframe layout
  (`WIREFRAME_FLOWS` in `packages/templates/src/wireframe-flow-data.ts`), its screens linked ([Clickable prototypes](#clickable-prototypes)):

| Template                   | Device  | Screens                                               |
| -------------------------- | ------- | ----------------------------------------------------- |
| Mobile App Wireframe       | iPhone  | Onboarding, Sign In, Home, Product, Checkout          |
| Social App Wireframe       | iPhone  | Feed, Stories, Post, New Post, Notifications, Profile |
| Delivery App Wireframe     | iPhone  | Shop, Search, Item, Cart, Tracking                    |
| Travel App Wireframe       | iPhone  | Search, Results, Boarding Pass, Explore               |
| Ride App Wireframe         | iPhone  | Sign In, Where To, Your Ride, Updates                 |
| Music App Wireframe        | iPhone  | Browse, Search, Now Playing, Podcast                  |
| App Sign Up Wireframe      | iPhone  | Welcome, Sign Up, Verify, Permissions, Get Started    |
| Account Settings Wireframe | iPhone  | Profile, Edit Profile, Settings, Help                 |
| Class Booking Wireframe    | iPhone  | Studios, Class, Book, Booked                          |
| Website Wireframe          | Browser | Home, Pricing, Sign In                                |
| Launch Site Wireframe      | Browser | Home, Pricing, Sign Up, Verify, Welcome               |
| Online Store Wireframe     | Browser | Shop, Product, Cart, Checkout                         |
| Blog Wireframe             | Browser | Blog, Article, Contact                                |
| Company Site Wireframe     | Browser | Home, Team, Help, Contact                             |
| Web App Wireframe          | Laptop  | Overview, Orders, Settings                            |
| Project Tool Wireframe     | Laptop  | Board, Tasks, Calendar, Team                          |
| Team Inbox Wireframe       | Laptop  | Inbox, Conversation, Notifications, Settings          |
| Tablet App Wireframe       | iPad    | Discover, Messages, Profile                           |
| Video App Wireframe        | iPad    | Browse, Search, Watch, Profile                        |
| Watch App Wireframe        | Watch   | Glance, Today, Alert                                  |
| Fitness Watch Wireframe    | Watch   | Workout, Heart Rate, Timer, Weather                   |
| Watch Music Wireframe      | Watch   | Now Playing, Up Next                                  |

A flow only uses layouts made for its device's form: the watch layouts on a watch, the rest on a phone, tablet,
laptop or browser (`template-flows.test.ts` pins it).

A flow's screens are white paper in either appearance (`TEMPLATE_PAPER`, docs/specs/008-canvas/template-quality.md
"Light and dark"): their greys, ink buttons and grey pictures are drawn for white, so in the dark editor the screens
stay white inside their dark devices, as an app in light mode shows on a dark desk, rather than putting light-grey
pictures and white fields on the dark sheet. A blank wireframe keeps the plain paper. An ink block that carries white words placed over it as their own texts (a boarding pass's band,
the event under way on a calendar) has its fill locked, and its quieter words are a grey no theme uses (`WF.onInk`), so
a theme whose colours include the ink or the placeholder grey never redraws the block pale or those words dark.

### A flow's own words

A flow's screens are the layouts' screens in the flow's own words, so every screen reads as part of one product:

- **Its name**: a flow may name its product (`brand`), which stands for the layouts' "Your App" wherever it
  appears (the nav's brand, "Sign in to Your App").
- **Its copy**: a flow, or one of its screens, may change any of a layout's words (`copy`): a search for linen
  shirts becomes flights from London to Lisbon on the Travel App's Results, a photo gallery becomes albums on
  the Music App's Browse. A word the layout writes more than once takes the flow's words in turn. A screen's copy
  wins over its flow's.
- No screen reads as another app's (a travel search listing shirts, a ride's updates liking a photo), no placeholder
  stands where a real name, product or price fits ("Product Name"), the prices and totals of one flow agree from
  screen to screen, and no list repeats a row it already showed. Every word fits its box
  (`page-lint`'s `templates.test.ts` pins it for every template).
- **Chips take their new words' width**: a row of chips (a feed's For You and Following, a class's times) sized for
  the layout's words is sized again for the flow's, at the same padding, and the chips after it on that row move along
  by the difference, so a word never wraps inside its chip (`refitChips` in `template-builders-wireframe-flows.ts`).
- **No empty words**: a bar with no title (a product page's) draws no text at all, so the editor's "Text" hint never
  shows on a template's screen.
- **No two flows share their words**: each flow names its own product (no two brands alike) and writes its own
  headlines, body copy, messages and rows, so no screen reads like another template's with the name swapped (the
  Launch Site is Brightside, rooftop solar paid monthly, not the Website's team tool; the Company Site is Tidewater,
  payroll). The interface's own phrases (Forgot Password?, Continue with Google, the terms box) may repeat.
  `template-builders-wireframe-flows.test.ts` pins it: no two screens alike with the brand set aside, and no two
  screens of one layout sharing more than half of their sentences.

### A flow's links

Every flow opens linked, so pressing **Prototype** on a fresh template walks through it:

- **The next step**: each screen's obvious next-step controls are screen links to the screen they lead to
  (Continue, Sign In, a product or a result, Add to Cart, Checkout, a tab bar's or nav's entries), named in the
  flow's data by the control's words, or by its icon (`icon:arrow-left`).
- **Back**: a screen's back arrow is a back link, except after a flow's last step (an order placed, a class
  booked), where it goes to the flow's first screen, as the app would.
- **Transition**: **Slide** on a phone, tablet or watch, **Instant** (absent) in a browser or on a laptop.
- **Every screen is reached**: from the first screen, following the links reaches every other screen of the flow.
- **No dead ends**: every screen has a way out (a link onward or back), so a walk through Prototype never stops on
  a screen with nothing to press; a working tool's screens (the Project Tool's) each link every other.
- **The page ids** are the template's own (`page-1`, `page-2`, ...), which the template's pages keep wherever it is
  applied (the start, `/new`, an agent's tab), so a link never arrives broken.

The controls that come linked:

| Template                   | Comes linked                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Mobile App Wireframe       | Continue and Skip, Sign In, a product, Add to Cart, Pay, the back arrows                                             |
| Social App Wireframe       | Stories, a post, the bell, the tab bar, Your Story, Cancel and Post, a name to its profile, the Post's back arrow    |
| Delivery App Wireframe     | the search field, a product, the bag, Add to Cart, Checkout, the back arrows                                         |
| Travel App Wireframe       | Search Flights, a flight, Trips, the destination, My Trip, the back arrows                                           |
| Ride App Wireframe         | Sign In, Choose a Ride, Confirm Standard, an update, the Updates tab bar                                             |
| Music App Wireframe        | an album, Podcasts, Search, a song, Play, the back arrows                                                            |
| App Sign Up Wireframe      | Continue and Skip, Create Account, Verify, Continue, Plan Something, the tab bar's Profile, the back arrows          |
| Account Settings Wireframe | Edit Profile, the settings cog, Cancel and Save, Profile, Help, Home, the back arrow                                 |
| Class Booking Wireframe    | a studio, Book a Spot, Pay, Done, the back arrows                                                                    |
| Website Wireframe          | the nav's Pricing and brand, Log In, Get Started, Start Free, Choose, Start Trial, Sign In                           |
| Launch Site Wireframe      | the nav's Pricing and brand, Log In, Get a Quote, Check My Roof, See the Savings, the plans, the logo, See My Report |
| Online Store Wireframe     | a product, the nav's Shop, Add to Cart, Checkout, Pay                                                                |
| Blog Wireframe             | the featured post, the nav's Latest and About, the brand                                                             |
| Company Site Wireframe     | the nav's Team, Help and Contact, the brand, Book a Demo                                                             |
| Web App Wireframe          | the sidebar's and nav's entries, Recent Orders                                                                       |
| Project Tool Wireframe     | the sidebar's entries on Board and Tasks, a task, the Calendar's meetings, the Team page's nav                       |
| Team Inbox Wireframe       | a message, Reply, the sidebar's Mentions and Settings, the nav's entries, the Conversation's back arrow              |
| Tablet App Wireframe       | the nav's Messages and profile, the Profile screen's nav, the Messages back arrow                                    |
| Video App Wireframe        | Search, a video, a result, the nav's Home and profile                                                                |
| Watch App Wireframe        | the step count, Messages, Dismiss (back)                                                                             |
| Fitness Watch Wireframe    | the heart rate, the time, the run, Cancel (back)                                                                     |
| Watch Music Wireframe      | the song, Up Next (back)                                                                                             |

`template-builders-wireframe-flows.test.ts` pins the links: every named control is on its screen, every link names
one of the flow's screens and never its own, every back arrow is a back link, every screen is reached, and pressing
Continue on a fresh Mobile App Wireframe's Onboarding goes to Sign In.

## Export

- A wireframe page exports as its whole device: the frame, the screen with its content clipped to
  it, and the system bars over it. PNG and SVG are **transparent** outside the device's outline (a
  device mockup is placed over other things); a PDF page stays white. Page thumbnails,
  the Minimap and agents' previews draw the frame too.

## Clickable prototypes

The stored links, their checks, and how agents read and write them. Any element on a wireframe page can link to another screen of the same tab.

### Screen links

- A **screen link** is an element link of kind `page`: `{ kind: "page", pageId, transition? }`. `pageId` names a
  page of the element's own tab; a link never reaches another tab's page (a tab or element link does that).
- A **back link** is `{ kind: "back", transition? }`: it goes to the screen shown before, and on the first screen
  shown it does nothing.
- **Transition**: `instant` (the same as absent), `slide` (the new screen slides in from the right; a back link's
  slides in from the left) or `dissolve` (the new screen fades in over the old). Under reduced motion every
  transition is instant.
- They are element links like the others: one per element, any element kind that takes a link (an arrow
  included), set and cleared the same way, and stored on the element as an additive field. An older build
  reads an element with one as an element with a link it does not know, and draws it unchanged.
- A screen link on an element that is not on a wireframe page is kept and does nothing.
- **On a copied page** (Duplicate, Bulk Create) a link to another screen still goes to that screen, so a copy of Cart
  goes on to the same Checkout; a link to the page it was copied from goes to the copy, as an element link within the
  page does.

### A link to a deleted page

Deleting a page leaves the links to it in place, so undoing the delete brings them back whole. A screen link
whose page is not on the tab is **broken**: it reads as broken everywhere it shows (what agents read) and never stops the tab loading, drawing, saving or
exporting. Linking the element again, or clearing its link, mends it.

## Share roles

A wireframe page is a page: an **Editor** chooses its device, orientation, frame look and system
bars, places layouts and edits what is on it; a **Participant** may change what is on it as on any
page and never the device; a **Viewer** sees it, never the Frame button, the popover or the
panel. Every control is gated on the session's `can` (`can.editPages` for the device), as every
page control is.

**Screen links** are content on an element: an **Editor** sets, changes and clears them on any element; a
**Participant** on what it added itself, as it changes anything else about what it added (the participant
content rule, never on someone else's element); a **Viewer** never.

## Collaboration and agents

- The device, orientation, frame look and system bars sync like any page field; everyone sees the
  same frame.
- The `wireframe` kind, `Page.device`, `Page.frameLook` and `Page.systemBars` are part of the
  design schema the api validates and agents read and write: `change_pages` adds a wireframe
  page (`{"op": "add", "kind": "wireframe", "device": "android"}`), changes its frame look and
  system bars (`{"op": "set", "page": 2, "frameLook": "light", "systemBars": false}`) and lays it
  out from a wireframe layout; a page's rectangle answers the screen's safe area beside the page's.
  As in the editor, the device is chosen as the page is added and never changed: a `set` naming a
  device is refused, and so are a device, frame look or system bars on any other kind of page
  (`not_a_wireframe`). A result line names a wireframe page's size by its device (`iPad landscape`).
- Screen links are an element's `link` field: agents set one with `update_site` or an edit operation's `set`
  (`{"link": {"kind": "page", "pageId": "page-1a2b3c4d", "transition": "slide"}}`, `{"link": {"kind": "back"}}`) and
  read it in a view's attributes as `link=page:<pageId>` or `link=back`, with `transition=<slide|dissolve>` when not
  instant and `broken` when the page is not on the tab. The page ids are the ones the `pages` view prints. A
  malformed screen link (no `pageId`, an unknown transition) is refused naming the field.

## Non-goals

- Links to another tab's screens, hover or timed triggers, and animated parts within a screen (a prototype
  goes from screen to screen on a press).
- A device catalogue per model year, or custom screen sizes (a blank page in Fit to Content
  is the free-size page).
- Device photography or brand marks on the frame; the frames are drawn, generic and theme-neutral.
- Responsive re-layout of content when a device changes (it is re-fitted, not re-flowed).
