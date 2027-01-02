# A space's Usage tab: three directions

A design, not a build. No product code changed. All names and numbers of use are invented; every limit, price and
label is the product's own, from `packages/subscription`.

**Build A, One Page.** Start with `a-contact-sheet.png`, then `states-contact-sheet.png`.

| Files | What they are |
| --- | --- |
| `now-*` | The real tab today, run with faked answers: Free and Pro, 1440, 1920 and 390, light and dark |
| `a-*` | A, One Page (recommended), with 1920 too |
| `b-*` | B, Pick One |
| `c-*` | C, This Month |
| `states-*` | Every state of A |
| `*-contact-sheet.png` | One sheet for each |
| `html/` | The pages the pictures were taken of. Open any of them in a browser |
| `source/` | The scripts that made them |

The space in the pictures is its owner's own space, shared with others, on 19 January. Free has 3 members, Pro has 8.

## 1. What is there now

### What is wrong with it

1. **It never says if the space is fine.** The first thing on the page is the plan. In `now-free-1440-light.png` Form
   Responses is full and AI Credits has 6 left, and you have to read 23 rows to find that out.
2. **Three kinds of thing look the same.** 9 limits fill up, 13 never do (Trash keeps 7 days), and Members shows its
   limit but not how many there are. They are all in one list, so the 9 that matter are lost in it.
3. **The name and its number are far apart.** At 1440 there are about 600 px of nothing between them, and more at 1920.
4. **Reset dates are missing.** It says "this month", never when that ends.
5. **Nothing says what happens at a limit, or what to do.** A full bar turns amber and that is all.
6. **Nothing says what used it.** A block of eight logos says "every app", which is no answer.
7. **Near looks like fine.** 44 of 50 has the same colour and words as 31 of 100. At the limit, only the colour changes.
8. **What Pro gives is on 21 of the rows and never added up.** "2,000 a member on Pro" leaves you to work out your own space's number.
9. **On a phone it is 23 tall rows** with the number under the name on the other side.
10. **If the numbers can't be read, the tab goes away.** You land on the Dashboard with no word why
    (`now-free-1440-light-service-failed.png`).
11. **A count that couldn't be read shows as 0.** When the media service doesn't answer, File Storage is left out of the
    answer, and `rowUsage` in `packages/subscription-ui/src/usage.ts` reads a missing count as 0.

### Every allowance

"Resets" is the first of the month, UTC. "Service" is the subscription service.

**These fill up**

| Name in the pricing table | Free | Pro | Resets | Where the number comes from | Split by app today | Split by person today |
| --- | --- | --- | --- | --- | --- | --- |
| Members in a Space | 5 | Unlimited | No | Accounts. The page already has the list, waiting invitations too | Not needed | It is people |
| Automation Runs | 250 | 2,000 a member | Monthly | Service, one total a month | **No** | No |
| Email to Board | 100 | Unlimited | Monthly | Service | Only liveplanner | No |
| Form Responses | 100 | 500 a member | Monthly | Service | Only liveplanner | No |
| Public Roadmaps | Not included | Unlimited | No | Service, one entry for each | Only liveplanner | No |
| Public Knowledgebases | Not included | Unlimited | No | Service, one entry for each | Only liveknowledge | No |
| AI Credits | 50 | 300 a member | Monthly | Service, one total a month | **No** | No |
| File Storage | 500 MB | 5 GB a member | No | Media, counted live | **Stored, not sent.** Each picture's row has its app. Uploaded files have none, so they are a source of their own | Uploaded files keep who sent them. Pictures don't |
| Walkthroughs Stored | 5 | 250 | No | Media, counted live | **Stored, not sent** | They are the space owner's own |
| Call Minutes | 1,000 | 2,000 a member | Monthly | Service | Only livehuddle | No |

**These don't fill up**

| Name | Free | Pro |
| --- | --- | --- |
| Reviews for a Person | Up to 2 | Unlimited |
| Your Own Rating Scale | Not included | Included |
| Subscribe to Calendar | Not included | Included |
| Custom Domains | Not included | Included |
| Reader Insights | Last 7 days | 180 days |
| Bring Your Own AI | Free | Free |
| AI Knowledge History | 30 days | 1 year |
| Version History and Snapshots | 7 days | Unlimited |
| Trash | 7 days | 30 days |
| Largest File | 50 MB | 50 MB |
| Google Drive Sync | Not included | Included |
| Diagrams Kept in GitHub | Not included | Included |
| Walkthrough Length | 5 minutes | 30 minutes |

**Who sees what today.** Everyone in a space sees its plan, limits and how much is used. Only admins see what it costs,
when it renews and whose card pays. Nobody is shown a split, because there isn't one.

**Also worth knowing**

- The service keeps 13 months of monthly totals. No page is sent them.
- Walkthroughs count for a space only when it is its owner's own. In any other shared space the count is always 0, so
  "0 of 5" there is misleading.

### Drawn here, but the data isn't there yet

| In the pictures | What it would take |
| --- | --- |
| "From" for Automation Runs and AI Credits, and the opened row | The service already knows which app is asking when it counts. It needs one new table (space, count, month, app), written in the same step. A D1 migration. Nothing can be filled in for the past |
| "From" for File Storage and Walkthroughs Stored | Media groups the rows it has by app and sends that too. No migration |
| Six months of bars (B only) | The service sends totals it already has. No migration |
| Time of the last numbers, when offline | The page remembers when it read them |

**Not drawn: a split by person.** It isn't recorded for anything but uploaded files, and a list of who used the most AI
is a choice about people, not about layout.

"At this month's pace" needs nothing new: it is what is used, over the days so far.

## 2. Three directions

What each borrows is from knowing these products, not from a fresh look at them for this job.

### A. One Page

A sentence that says how the space is, what needs attention under it, then one table, then what the plan includes, then
Pro. *Borrows from Vercel's and GitHub's usage pages: one table, one line for each thing, the same columns all the way
down.*

- **Good:** every question is answered without a press. Names and headings are the pricing table's. Free and Pro have
  the same ten rows and columns.
- **Less good:** it is the longest of the three on a phone.

### B. Pick One

A list on the left, everything about one allowance on the right. On a phone the list opens a page. *Borrows from
battery and storage settings on a phone: what is big, then press for why.*

- **Good:** the best answer to "why is this going so fast?". The shortest phone page.
- **Less good:** one answer at a time. What happens at a limit is hidden for the other nine. It leans hardest on data
  we don't have: without the split and the months, the right side is nearly empty.

### C. This Month

The month is a line with today marked on it. A bar past today is going faster than the month. A switch shows the same
month on Pro. *Borrows from a phone plan's data page: how much is gone against how much month is left.*

- **Good:** the only one that warns before 80%. It shows Automation Runs ending on 28 January at 168 of 250. The switch
  is the clearest case for Pro of the three.
- **Less good:** a guess is the main thing on the page, and early in the month it is a poor one. Storage and members
  don't fit a month, so they need a second idea. The pricing table's groups are lost.

## 3. Build A

It is the only one that answers all four questions at a glance, and the only one that is still good on the day before
any new data exists: "From" says "Every app" until there is a split.

**Take from B:** a row opens to show where it went (`states-12-row-open-*`).
**Take from C:** the pace, in one sentence, only for something already running low.

### How it works

- **Three states, never by colour alone.** From 80%: an outlined tag with what is left. At the limit: a filled tag with a
  padlock, and the bar turns amber. Over: a dark tag with by how much, and the part past the limit is striped.
- **The top says the worst first:** over, then at the limit, then running low. Each has what happens, and one thing to do.
- **"On Pro" is your space's number.** 900, not "300 a member". On a Pro space it says what each member adds.
- **Nothing jumps.** Headings, names and reset dates are drawn at once. Only numbers wait, in the space they will take.
  The one thing that could push the page down is the attention list, so the browser remembers how many were there last
  time and holds that room.
- **Keyboard and screen reader.** Real headings in reading order. The table uses a table's roles, as the pricing
  comparison does. Rows that open are buttons that say if they are open. Each bar says its name and "44 of 50 this month".
  The top sentence is a status, so it is read out when it arrives.
- **Widths.** Under 1024 px rows stack. From 1760 px the plan and Pro move to a column on the right.

### What was checked

A script read all 88 pages: text contrast is at least 4.5 to 1 on plain grounds, no text is cut and no page scrolls
sideways. It was tried on planted faults first and found them. It doesn't read text on the blue Pro panel or the
half-faded buttons shown offline. These are pictures: keyboard and screen reader use is a plan, not tested.

### The states

| Picture | State |
| --- | --- |
| `states-01` | All fine |
| `states-02`, `03`, `04` | One near, one at, one over |
| `states-05` | Pro, with unlimited ones |
| `states-06` | New and empty |
| `states-07` | Loading |
| `states-08` | Offline, with the last numbers |
| `states-09` | Couldn't load. The tab stays |
| `states-10` | Some counts missing |
| `states-11` | A member who isn't an admin: Ask an Admin, no split |
| `states-12` | A row open |
| `states-13` | Offline, with nothing read yet |

### The plan

One piece of work, one pull request, in this order.

1. **Specs.** `liveworkspace/docs/specs/019-subscription/subscription.md` ("What people see", "Meters") and
   `liveworkspace/docs/specs/004-index/one-explorer.md` ("Usage"), then their blueprints.
2. **Data.**
   - `liveworkspace/apps/subscription`: a migration for the count by app, written in `src/meters/spend.ts`, with the app
     passed from `src/internal-routes.ts`; read in `src/meters/usage.ts` and sent from `src/me.ts`. It has to follow a
     space that changes hands (`src/own-spaces/`) and be cleared with the old months (`src/sweep.ts`).
   - `liveworkspace/apps/media/src/owners-usage.ts`: the same counts by app. `src/media-usage.ts` in the subscription
     service passes them on.
   - `packages/subscription/src/wire.ts`: an optional split on each count, so an older answer still reads.
3. **Words.** `packages/subscription/src/rows.ts`: one short line for each limit, and what happens at it, beside the
   labels. Say once which rows fill up.
4. **Parts**, in `packages/subscription-ui/src/usage-list/`: new `UsageSummary`, `UsageTable`, `PlanIncludes` and
   `UsagePro`. `usage.ts` gets the "over" state, the pace, and "not known" in place of 0. `UsageMeter.tsx` gets the
   stripes.
5. **The tab.** `packages/explorer/src/explorer/space-tabs/UsageCard.tsx` becomes the page. `TeamUsage.tsx` and
   `MyWorkUsage.tsx` stay thin over it. `TeamView.tsx`, `SpaceHead.tsx` and `own-usage.ts` keep the tab when the read
   fails.
6. **Tests and help.** Each state, and the help article on limits.

**Reused:** the rows, groups and tiers, `UsageMeter`, `RowAppLogo`'s marks, `ProBadge`, `Callout`, the upgrade and Ask
an Admin dialogs, the Pro panel's ground (`ui/picture-ground.tsx`).

**Removed:** the plan band in `UsageCard`, the `UsageList` rows, and the eight-logo block on this page.

### To decide

1. **May members see the split by app?** Today they see totals only. The pictures keep it to admins. I would keep that.
2. **Is the new table worth a migration?** Without it the page still works, and two rows say "Every app". I would do it.
3. **Settings has the same list** (Your Usage). I would give it the same rows, stacked as on a phone, so there is still
   one list.
4. **Walkthroughs in a shared space that isn't its owner's own.** I would show the limit in words there, with no count.
5. **The Dashboard's Pro card has a pink glow.** The panel here uses indigo. I would change the card to match.
