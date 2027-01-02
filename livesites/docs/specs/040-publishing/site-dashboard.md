# Site dashboard

**Dashboard** is one place to see how a site is doing: whether it is live, what needs its people, how many visits it
had and where they came from. It sits beside Pages in the left sidebar (Thomas: "We could have pages and then
dashboard. And if I flick to the dashboard, it doesn't show me the pages in the middle of the content. It just shows me
like a dashboard of everything that I need to know."). How it is built is in
[blueprints/site-dashboard.md](blueprints/site-dashboard.md).

## The switch

The left sidebar has a two-part switch at its top, **Pages** and **Dashboard**, the one control liveknowledge's Pages
and Recent use (`@liveworkspace/workbench` `SidebarViewSwitch`).

- **Dashboard replaces the page canvas**, and the category bar, Style and the zoom controls with it. Nothing is
  selected while it shows, and the page's own keys do nothing.
- **Pages comes back to the same page and place**: the canvas stays as it was under the dashboard, at its page, scroll
  and zoom.
- The sidebar's list becomes jump links: **Publishing** (amber "3 Changes", green "Live", or "Not Live"),
  **Needs You** (a count, or green "None"), **Visits** (the last 30 days' number), **Pages** (how many) and
  **Came From**. Preview and Collapse stay at the foot.
- Folded, the rail shows two icons, Pages and Dashboard, over Preview and Expand; while Pages is chosen its page icons
  follow. On a phone the switch is in the dashboard's top row, between the app button and Publish; from the page, the
  toolbar's Dashboard button, beside Pages, opens it.
- A site always opens on Pages. Going to a problem, or opening a page from the command menu, goes back to Pages.

## Who sees it

| Role                                          | The switch | The numbers |
| --------------------------------------------- | ---------- | ----------- |
| The owner and Editors of the whole site       | Yes        | Signed in   |
| An Editor who is a guest (not signed in)      | Yes        | No          |
| A Participant                                 | No         | No          |
| A Viewer, a one-tab link, a Community visitor | No         | No          |

The rule is the Publish panel's: who may publish may see the numbers. A Participant reads the site's state in
Site Status, as before, and not its visits: a link sent out for feedback must not show a business's traffic. The server
decides, from the grant, on every request; hiding the switch is only presentation. A guest Editor is asked to sign in
in the visits' place. An Offline site has no dashboard until it is synced.

## What it shows, in order

1. **The live site.** A picture of the home page with its address, and beside it: a status pill (green Live, amber
   Changes Not Published, grey Not Published), one large line, the address as a link that opens the site in a new tab,
   with Copy Link and Open Site as icons beside it (each named, with a tooltip, and 44 px to touch), when it was last
   published and by whom, then the publish button and Preview. A long address is cut short, never pushing the icons out.
   In a third column, by what the site needs:
   - **Never published:** **What Gets Published**: how many pages and their names, and what is worth a look, saying it
     doesn't stop the publish only when none of it does. The address shown is the one the site's own name would get; an
     unnamed site shows none. The picture is greyed.
   - **Changes waiting:** **What Has Changed**: up to three pages or parts, each with what changed ("Page edited",
     "Colours changed"), then how many more.
   - **Up to date:** the estimated [Speed](publishing.md#speed) figures, one row each with Good, Needs Work or Poor. How
     they are worked out is behind **Estimated**, read on hover, focus and by a screen reader.
2. **Needs You.** One list of problems, then new answers, each with one button that does it. With nothing in it, one calm
   row with a green tick, a heading and a sentence, with no picture or buttons of its own, never a bare line.
   [Timed changes](timed-changes.md#what-people-see) have a card beside it: what is coming, what shows and when it
   ends, and what waits for a yes.
3. **Let It Run Itself**, a quiet card on a live site: the three
   [ready-made rules](../013-workspace/automations.md#offered-where-it-helps) this kind of site is suggested, each opening
   on its questions. One that is on gives way to another. With all of them on it says how many rules look after the
   site, which runs next and when, with **See Rules**. Only a signed-in Editor of the whole site sees it.
4. **Visits** and **Came From**.
5. **Pages**, most visited first, each with its views ("4,817 views", "1 view"), and "1 to Fix" on a page with problems
   of its own. Five across where there is room, two on a phone. Choosing one shows that page's own last 7 and 30 days and
   where its visitors came from.

The jump list marks the part in view. Everything under the live site is drawn together once the visits, answers and links
have answered, or after four seconds, so nothing on it jumps as they arrive.

The foot says since when visits are counted and what a visit and a view are.

Every empty state is a designed card with an icon, a short heading and a helpful sentence: not published yet, no visits
yet, numbers that could not be read (with Try Again), and a guest asked to sign in.

## Needs You

The all clear speaks only for what was looked at. For a guest Editor, or when the links or answers could not be asked
for, it says nothing of links or answers, and why. A page removed since publishing keeps its name in What Has Changed.

| Problem                                                | Its button     | Opens                                       |
| ------------------------------------------------------ | -------------- | ------------------------------------------- |
| A link to a page the site doesn't have                 | Show Me        | The link, selected on its page              |
| A link to another website that can't be found any more | Show Me        | The link                                    |
| A social site's placeholder link                       | Show Me        | The link                                    |
| A page with no title                                   | Name Page      | That page's settings                        |
| No social picture for the site                         | Choose Picture | The Social Picture window                   |
| A picture with no description                          | Show Me        | The picture                                 |
| A connected section with nothing connected             | Show Me        | The section                                 |
| A Contact form sent to nobody                          | Show Me        | The form                                    |
| Answers kept in Enquiries and not sent                 | See Enquiries  | The Enquiries window, at Not Sent           |
| A scheduled or automatic publish that was stopped      | See Why        | The Publish panel                           |
| A form's new answers                                   | Open Plan      | The plan they are kept in                   |
| A Contact form's new answers                           | See Enquiries  | The Enquiries window, which marks them seen |

- **Links to other websites** (`https` ones) are asked for once a day at most, when the dashboard is opened: at most 40 of a site's
  links, through the SSRF-safe fetch every outside address goes through. Only a website that isn't there (its name
  doesn't resolve) or a page that answers 404 or 410 is a problem. A site that is slow, refuses robots or fails for a
  moment is not.
- **New answers.** A Form section's are liveplanner's own: how many the form holds and how many this person has not
  seen, as its Form tab says, asked with the person's own access. A form in a plan they can't open is left out.
- **Contact answers** are kept in [Enquiries](enquiries.md). The dashboard shows one number for each form (never what was
  sent or who sent it) and how many each person has not seen. See Enquiries opens the window and marks them seen.

## What is counted

The host Worker counts a page as it serves it. A published page gains nothing: no script, no cookie, no extra request.

- **A view** is one page of a live site opened by a person.
- **A visit** is a view that arrived from outside the site: an address typed in, a bookmark, an app, or a link on
  another website. Moving between the site's own pages is more views of the same visit.

Both are told from that one request, so nobody is followed from page to page, and two views are never joined together.

| The request                                                                        | View | Visit |
| ---------------------------------------------------------------------------------- | ---- | ----- |
| Names another website as where it came from                                        | Yes  | Yes   |
| Names this same site                                                               | Yes  | No    |
| Names nothing, and the browser says the person went there directly                 | Yes  | Yes   |
| Names nothing, on a free address, and the browser says a page sent it there        | Yes  | No    |
| Names nothing, on a custom domain, and the browser says another site sent it there | Yes  | Yes   |
| Is a look from the editor, or a page pressed on to from one                        | No   | No    |
| Came from the app itself (the person check's way back)                             | No   | No    |

**A look from the editor** is marked on its address: Open Site and every other link the editor gives to the published
site ends in `?ls-look=<today's UTC day>`. The host counts nothing for a marked request, and marks the links to the
site's own pages on the page it answers, which is never cached, so pressing on through the site counts nothing either.
The mark holds for that day and the next. It says nothing about who is looking, and no cookie is set. Copy Link copies the
unmarked address. A link a page's own script follows, or a form's thank-you page, drops the mark.

**A free address's own pages name nothing.** They run sandboxed ([Headers](hosting.md#headers)), so the browser hides
where a press on one of their links came from and calls it "another site". Counting those as visits would make every page
a new visit, so there a view that names nothing and was sent by a page is never a visit. The cost is a link on another
website that hides itself (`noreferrer`): its visit to a free address is counted as a view only. On a custom domain it is
a visit, Typed In or Unknown.

**Left out**: previews (they are never served by the host), `HEAD` and every method but `GET`, pictures, files, feeds and
anything that is not a page, error pages and redirects, prefetches and prerenders, requests that are not for a whole page
in a tab, known bots and link previewers by their user agent, a request with no user agent, and looks from the editor. Some
bots pass as people, so the numbers are close, not exact. The owner opening the address by hand counts: telling that
apart would need to know who they are.

## What is kept

Daily totals, in the site's own storage, and nothing else:

- site, page, day: views and visits
- site, page, day, referring website's name: visits
- site, Contact form: answers received, as one number

**Never kept, and never written to a log**: a cookie, an IP address or network, a user agent, a country, a device, a time
finer than the day, any identifier, or the address someone came from beyond its website's name.

- **A referring website's name** is its host in lower case without a leading `www.`: no path, query, port, user name or
  IP address. An IP address, a name with no dot, or anything that is not a well-formed host is not kept: the visit is
  Typed In or Unknown.
- At most **100** different names are kept for a site a day. Past it, visits are kept under **Other Websites**, so a flood
  of made-up names can't fill the storage.
- **A day is a UTC day.**
- **400 days** are kept, then dropped by the site's own daily upkeep, visited or not: a full year and the month to compare
  it with.
- **Deleting the site** for good deletes its counts with its storage, and so does closing the owner's account. A copy of
  a site starts with none. How many answers someone has seen goes with their account.
- **Download Your Data** has them as two tables in the site's folder, Visits and Referring Websites.
- Unpublishing keeps them. Roll Back changes nothing.

Left out on purpose: bounce rate, time on a page, where people leave, countries and devices. They need following someone
or keeping more about them.

## How it stays out of the way

- **After the answer, never before it.** The count is noted in memory once the page's answer is ready and sent later, so a
  visitor's page never waits on it. Any failure is dropped with one line in the log naming no visitor: a count is never
  worth a page.
- **Every view reaches the Worker.** A page is `max-age=0, must-revalidate`, so a browser asks again each time and a
  `304` is a view too; Cloudflare runs a Worker ahead of its cache, and the host's own edge cache is read inside it. A page
  a browser shows again from Back without asking is not counted.
- **Grouped.** Each running copy of the host gathers its views for 10 seconds and sends them as totals, so a busy site
  makes one write a page every 10 seconds from each, not one a view. A copy stopped in between loses at most those.

## Comparing

Last 7 Days and Last 30 Days end with today. Each shows its change on the days before once counting has run for both
spans (14 and 60 days), and when there was something before to compare with. Until then it is left out, never "0%".
