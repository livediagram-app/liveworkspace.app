# Automations

Rules a site runs on its own: when something happens, if some conditions hold, then do these steps. The feature is
the platform's, built once and the same in every app: [Automations](../../../../liveworkspace/docs/specs/018-automations/automations.md) holds what a rule is, where rules live
and run, the limits, who may do what, the shared triggers, conditions, steps and values, Connections, Test Rule and
Run Rule. This spec holds only what this app adds.

## Where it is

**Automations** in the footer's **Tools** menu, in the Automate group, where Webhooks was. Webhooks is gone as a tool
of its own: the addresses a rule posts to are **Connections**, a tab of the Automations screen
([Connections](../../../../liveworkspace/docs/specs/018-automations/automations.md#connections)).

## Share roles

| Role                                    | Automations                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Editor** of the whole site, signed in | Everything: rules, Run Rule, Test Rule, the Audit Trail, Connections                                                |
| Editor through a link to one tab        | No Automations row; the routes answer 403 `automations_need_editor`, a rule's summary too (it names the other tabs) |
| **Participant**, **Viewer**             | No Automations row; a rule's changes read "Automation · <rule>"                                                     |
| A guest (an Editor link, signed out)    | The row opens to **Sign In**                                                                                        |
| An API token of an Editor               | Lists, adds, changes, tests and runs rules; no secrets, connections or Revert to Snapshot                           |

A site kept **Offline** offers **Sync Site** first: it has no rules until it is stored.

## New features that mean "when this happens, do that"

From here on they are built as automations, never as a setting of their own: a trigger, a step, a condition or a value
in the kinds below, a ready-made rule where people will want one, and, where a person would look for it, a shortcut
that writes that ordinary rule ([Shortcuts](#shortcuts)). A setting is for how the site is, a rule for what happens
to it. What was considered, and what was decided (Thomas, 2026-12-31: "do add some shortcuts ... Just make your own
decisions there"):

| Part                                                                                  | Decision | Why                                                                                              |
| ------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------ |
| On a Date, Approval Given (triggers, shared by every app)                             | Built    | a day once, and a sign-off, are any item's                                                       |
| Site Published, Publish Failed, Connected Content Changed, Changes Waiting (triggers) | Built    | the moments a website has                                                                        |
| Publish Site, Show or Hide a Section (steps)                                          | Built    | what a person does by hand on a schedule                                                         |
| Publish a Site from another app's rule                                                | Built    | "when this plan's card is Done, publish the site"                                                |
| Has Unpublished Changes, Has Problems (conditions)                                    | Built    | the two questions the Publish panel answers                                                      |
| Site Address, What Changed, Problems Found (values)                                   | Built    | a message worth reading names them                                                               |
| Problem Found, and the dashboard's Tell Me When This Happens                          | Later    | they come with the dashboard's own checks (Work Tracker 2107)                                    |
| Custom Domain Changed (trigger)                                                       | Later    | rare, and the panel says it already                                                              |
| Show a Notice, Change Part of a Page, Put It Back (steps)                             | Built    | a closure notice that comes and goes ([Timed Changes](../040-publishing/timed-changes.md))       |
| Show or hide a whole page (step)                                                      | Later    | a page's address, navigation and links go with it                                                |
| Contact Form Answered (trigger), and sending a form's answers by a rule               | Built    | one way to send things, with the answer kept first ([Enquiries](../040-publishing/enquiries.md)) |
| Visits Reached (trigger)                                                              | Dropped  | a number to watch belongs on the dashboard                                                       |
| Roll Back (step)                                                                      | Dropped  | a failed publish never replaces the live site, so there is nothing to undo                       |

Other settings looked at, and left as they are: **Republish daily** and **Notify me on publish** never existed as
settings and are rules now; **Built with livesites**, the address, pictures and the Theme say how the site is; a custom
domain that never connects is released by the platform's own sweep, which is nobody's choice. Logged for later: hide a
section once a connected form closes, and leave a page out of the navigation between two dates.

## Triggers of its own

Beside the shared ones (Scheduled, On a Date, Run by Hand, Incoming Webhook, Edited, Then
Quiet, Not Edited For, Snapshot Taken, Someone Joined, Access Requested, Approval Given, and the comment and action
triggers). The first five stand in a **Website** group of their own in the pickers:

| Trigger                       | Kind                | Starts when                                                                        | Picks                                    |
| ----------------------------- | ------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------- |
| **Site Published**            | `site_published`    | a publish went live, by a person or a rule (never a Roll Back)                     | none                                     |
| **Publish Failed**            | `publish_failed`    | a publish was stopped by a check, a source or an error; the live site is as it was | none                                     |
| **Connected Content Changed** | `connected_changed` | something the site shows from another app was edited, then left for five minutes   | which one; a card's move (both optional) |
| **Changes Waiting**           | `changes_waiting`   | changes have waited unpublished for a number of days, checked daily at a time      | the days (1 to 90) and the time          |
| **Contact Form Answered**     | `contact_answered`  | a visitor sent a Contact form, and the answer is kept                              | the form (optional)                      |
| **Agent Made Changes**        | `agent_changed`     | an agent (an API token) changes the site of a tab                                  | a tab (optional)                         |

- **Site Published** and **Publish Failed** hear a rule's publish as well as a person's, whatever that rule's "Let this
  rule's changes start other rules" says: that is what they are for. They never start the rule that published, nor one
  already in the chain. A publish refused before it began (not signed in, no address, the hour's limit, one already
  running) is not a failed one.
- **Connected Content Changed** waits until five minutes after the last edit, so an hour of writing is one run. At
  most one publish in ten minutes comes from it, whichever of the site's rules hear it: one due sooner waits its turn.
  Only what the rule's author can open is heard ([site-sources.md](../../../../liveworkspace/docs/specs/004-index/site-sources.md)).
- **Connected Content Changed, when a card moves.** Given a column (and, if picked, one card), it starts only when a
  card the site shows moves into that column, and knows the card: `{{card.title}}` and `{{card.column}}`. A card the
  site doesn't show is never heard, and the first look only learns where the cards are.
- **Changes Waiting** counts from the first save after the last publish, and runs once for each such stretch. A site
  never published, or one whose changes were undone, has none waiting.
- **Contact Form Answered** is spam-checked before it starts, and the answer is in Enquiries before it does. "Every
  answer is kept in Enquiries first, then the steps run. If one step fails, the others still go." It carries the
  answer's id, never its words.
- Site Published and Publish Failed name who published; Connected Content Changed and Changes Waiting have nobody
  behind them.

**No Component Changed.** livedesign's Component Changed hears its library of main components, which a site has
none of: a site's components (Save as Component) live in its site and change with its tab, so that trigger would
never fire. livesites leaves it out of its kinds, its pickers, its templates and its agents' rule format (Work Tracker
review, 2026-12); a change to a site, a component's included, is heard by **Edited, Then Quiet** and, from an agent,
by **Agent Made Changes**. A token's write through the fork's component routes is still Agent Made Changes, with no
tab.

The [blueprint](blueprints/automations.md) holds how livesites wires the platform's engine and mounts its screen.

## Steps of its own

| Step                            | Kind           | Does                                                                                     | Picks                       |
| ------------------------------- | -------------- | ---------------------------------------------------------------------------------------- | --------------------------- |
| **Publish Site**                | `publish_site` | sends every waiting change live, as the **Publish** button does                          | none                        |
| **Show or Hide a Section**      | `show_section` | shows a section, or hides it, on every device                                            | the section; Show or Hide   |
| **Show a Notice**               | `show_notice`  | puts a bar of words across the top of every page                                         | the words; a link           |
| **Change Part of a Page**       | `change_part`  | changes chosen words, a picture or a link on the live site                               | the part; what it becomes   |
| **Put It Back**                 | `put_back`     | takes down what this rule, or another, put up                                            | which rule's change         |
| **Make a Card from the Answer** | `answer_card`  | makes a card in a plan, every answer in its own field (only under Contact Form Answered) | the plan, card type, status |

Show a Notice, Change Part of a Page, Put It Back, and Show or Hide a Section when made from now on, go live by themselves and take nobody's unfinished
edits with them: [Timed Changes](../040-publishing/timed-changes.md) is their spec. They need no Publish Site after
them. Show a Notice and Change Part of a Page may **Ask a Person First**, and always do for words from outside the site.

### Publish Site

- **The button's own path.** The same function, checks, moderation, limits, pictures and history as a person's press.
  It appears in the History as "Automation: <rule>". A rule sends **everything** waiting: one change on its own can't
  be sent, by a rule or by hand, and every form that makes such a rule says so.
- **As the rule's author, checked at that moment.** The author must still be able to edit the whole site. One who
  can't pauses the rule at once ("Stopped: no access to this site"), and anyone who can edit the site may **Take Over
  Rule**. Connected content is read as the author too, with a short-lived read-only grant for each item the site
  shows, made when the rule runs and never kept.
- **Never something only its author can open.** A person publishing looks at the page; a rule does not. So a rule
  sends a connected source only when that exact source is live already, or when whoever put it on the site can open it
  themselves at that moment
  ([Connected content "What a rule may publish"](../050-connected-content/connected-content.md#what-a-rule-may-publish)).
  Otherwise the publish is stopped: "The Articles section on the home page shows something new that hasn't been
  published by hand yet. Publish once by hand, and the rule can take it from there." It never says the item's name.
  Has Unpublished Changes, Has Problems, Test Rule and every value a message uses go through the same check.
- **An account's rule only.** A guest's rule, or a closed account's, publishes nothing.
- **It never makes a first publish.** Choosing the address and going public is a person's act: "Publish this site once
  by hand first". An unpublished site stays unpublished, and a held or taken-down one stays as it is. Each is Skipped,
  never a failure.
- **Nothing new, nothing done.** With no change on the site and no connected content newer than what is live, it says
  "Nothing new to publish" and the run is Skipped. A rule that only publishes then spends no automation run.
- **A stopped publish leaves the live site as it was**, fails the run, and emails the site's owner why, once for each
  rule and reason until a publish goes live. The Publish panel shows it too.
- **Limits.** The site's 60 publishes an hour are shared, and rules may use at most **20** of them, so a person can
  always publish. Past that, or while the account's publishes are held back, the step is Skipped and says so. A
  publish already under way is waited for.

### Show or Hide a Section

Made from now on, it goes live by itself (`live`, [Timed Changes](../040-publishing/timed-changes.md)) and the
section's own switches stay as they are. The rest of this section is how a rule made before, without `live`, works.

It changes the section's **Visibility** switches, so the panel, the canvas and the rule never disagree. **Hide**
turns it off on Desktop, Tablet and Phone. **Show** turns it back on, except on a Tablet or Phone it was switched off
on by itself. Like any change it waits for a publish, so a rule usually follows it with Publish Site. At the end of
an On a Date with an end the step does the opposite. A section since deleted fails the step, and the rule's row says
what it needs. It is never an edit, so it starts no Edited, Then Quiet.

## Conditions of its own

| Condition                   | Kind               | Holds when                                                                                       |
| --------------------------- | ------------------ | ------------------------------------------------------------------------------------------------ |
| **Has Unpublished Changes** | `site_unpublished` | the site, or something it shows, differs from what is live (or, with Not, does not)              |
| **Has Problems**            | `site_problems`    | the checks that stop a publish would stop one now (or, with Not, would not)                      |
| **Answer**                  | `answer`           | a field of the answer contains some words, is exactly them, or is empty (or, with Not, does not) |
| **Not Replied**             | `not_replied`      | nobody has marked the enquiry as replied; asked again after a Wait                               |

The last two stand only under Contact Form Answered. Each is worked out only for a rule that names it. In a rule's sentence they read as part of it: "if the site has
unpublished changes".

A rule saved before (the fork offered the step) still holding one is the platform's
[step an app no longer offers](../../../../liveworkspace/docs/specs/018-automations/automations.md#a-step-an-app-no-longer-offers):
livesites lists `add_tab` in its kinds' `unavailableSteps`, named **Add a Tab from a Template**, with the reason "A
site has one page tree in one tab, so a rule can't add a tab. Remove this step." The rule loads and reads as any
other; its step's card says **Not Available** with that reason; a run skips the step and ends Skipped with it once
the rest is done; and saving the rule again is refused, on that step, until it is removed or changed.

## Values of its own

| Value                | Chip                | Reads                                                                                                 |
| -------------------- | ------------------- | ----------------------------------------------------------------------------------------------------- |
| `{{site.address}}`   | **Site Address**    | the live site's address; empty before a first publish                                                 |
| `{{site.changes}}`   | **What Changed**    | what the publish sent ("Home, Menu and the Theme"), or, under any other trigger, what is waiting      |
| `{{card.title}}`     | **Card Title**      | the card whose move started the rule; empty under any other trigger                                   |
| `{{card.column}}`    | **Card Column**     | the column it moved to                                                                                |
| `{{action}}`         | **Job**             | the job a comment gave or ticked off, only under Action Assigned and Action Done                      |
| `{{assignee}}`       | **Given To**        | whose job it is, by name, only under Action Assigned                                                  |
| `{{site.problems}}`  | **Problems Found**  | what stopped the publish, or what it found worth a look; under any other trigger, the same checks now |
| `{{answer.all}}`     | **Every Answer**    | every answer under its question, only under Contact Form Answered                                     |
| `{{answer.email}}`   | **Visitor's Email** | the form's first email field, when it reads as an address                                             |
| `{{answer.<field>}}` | the field's label   | one answer. Kept by the field's id, so renaming a label breaks nothing                                |

An answer's words, like a card's, come from outside the site, so
a person is asked before they are put on it.

## Templates

The ready-made rules show what a website can do by itself, so people see it and then think beyond it. There are
thirty-five, in six groups. Each says in one plain sentence what it does for the site, shows its steps as a picture
before it is chosen, asks at most three questions, and is an ordinary rule once it is on.

| Template                                | For the site                                                                       | Trigger                                 | Steps                                                          | Asks                                      |
| --------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------- | ----------------------------------------- |
| **Publishing**                          |                                                                                    |                                         |                                                                |                                           |
| **Publish Every Friday**                | Your week's changes go live on Friday at five, if nothing is wrong.                | Scheduled                               | If Has Unpublished Changes and not Has Problems, Publish Site  | The day and time                          |
| **Publish When Approved**               | The site goes live the moment someone you trust says yes.                          | Approval Given                          | Publish Site                                                   | Whose approval (anyone asked, by default) |
| **Tell Me When It's Live**              | You get an email with the address and what changed.                                | Site Published                          | Send Email                                                     | Nothing                                   |
| **Remind Me About Unpublished Changes** | A nudge when edits have waited a week, so they aren't forgotten.                   | Changes Waiting                         | Send Email                                                     | How many days                             |
| **Publish and Tell Everyone**           | One press keeps a snapshot, publishes, and tells the team what's new.              | Run by Hand                             | Take Snapshot, Publish Site, Notify                            | Who to tell                               |
| **Publish From Another Tool**           | Something you already use can tell the site to go live.                            | Incoming Webhook                        | Publish Site                                                   | Nothing                                   |
| **Enquiries**                           |                                                                                    |                                         |                                                                |                                           |
| **Email Me Each Enquiry**               | When someone fills in your form, what they wrote lands in your inbox.              | Contact Form Answered                   | Send Email                                                     | Nothing                                   |
| **Make Each Enquiry a Card**            | Every enquiry becomes a card on your plan, so none is forgotten.                   | Contact Form Answered                   | Make a Card from the Answer                                    | The plan and column                       |
| **Enquiries to Slack**                  | Each enquiry is posted in a channel, so whoever is free can answer.                | Contact Form Answered                   | Post to Slack or Teams                                         | The channel                               |
| **Right Person for Each Enquiry**       | One kind of enquiry goes to one person, the rest to another.                       | Contact Form Answered                   | If / Else on an answer, Send Email either way                  | The word, and the two people              |
| **Follow Up if Nobody Has Replied**     | If an enquiry is still unanswered after two days, you hear about it.               | Contact Form Answered                   | Wait 2 days, if Not Replied, Send Email                        | How long, and who to remind               |
| **Dates**                               |                                                                                    |                                         |                                                                |                                           |
| **Closed for the Holidays**             | A notice goes up on one date and comes down on another, every year if you like.    | On a Date, with an end                  | Show a Notice, Change Part of a Page, back at the end          | Its own window: the dates and the words   |
| **Sale or Offer**                       | New words, prices or a banner for set dates, then back to normal.                  | On a Date, with an end                  | Show a Notice, Show or Hide a Section, back at the end         | Its own window: the dates and the words   |
| **Event Finished**                      | Once the day has passed, Book Now becomes See You Next Year.                       | On a Date                               | Change Part of a Page, Send Email                              | The date, and the button and its words    |
| **Summer Opening Hours**                | Your summer hours appear in June and your usual ones return in September.          | On a Date, with an end, every year      | Change Part of a Page, back at the end                         | Its own window: the dates and the hours   |
| **Fresh Content**                       |                                                                                    |                                         |                                                                |                                           |
| **Republish When an Article Changes**   | Edit an article in your knowledgebase and the page keeps up.                       | Connected Content Changed               | Publish Site                                                   | Nothing                                   |
| **Update From a Plan**                  | Move a card to Sold Out and the site says so until the next day, once you say yes. | Connected Content Changed, a card moves | Change Part of a Page (asks a person first), Wait, Put It Back | The plan and column, and the words        |
| **Share What's New**                    | When the site changes, a short summary goes to your Space.                         | Site Published                          | Summarise with AI, Post in a Space                             | The Space and its tab                     |
| **Keep a Record of Each Month**         | A page on how the site stands, written for you every month.                        | Scheduled                               | Summarise with AI, Write a Page in a Knowledgebase             | The knowledgebase                         |
| **Is This Still Current?**              | A reminder when nobody has touched the site for three months.                      | Not Edited For                          | Send Email                                                     | How many days                             |
| **Watching**                            |                                                                                    |                                         |                                                                |                                           |
| **Problem Found**                       | A check every morning, and an email only if something is broken.                   | Scheduled                               | If Has Problems, Send Email                                    | The time                                  |
| **Tell Slack When a Publish Fails**     | Your channel hears at once if the site couldn't go live, and why.                  | Publish Failed                          | Post to Slack or Teams                                         | The channel                               |
| **Weekly Site Summary**                 | A short Friday email on the site and what is waiting to go live.                   | Scheduled                               | Summarise with AI, Send Email                                  | The day and time                          |
| **Snapshot Every Friday**               | A copy of the site is kept each week, so you can always go back.                   | Scheduled                               | Take Snapshot                                                  | The day and time                          |
| **Snapshot After a Busy Day**           | When editing goes quiet for an hour, a copy is kept.                               | Edited, Then Quiet                      | Take Snapshot                                                  | How long to wait                          |
| **Reset a Practice Site**               | Let people try things, then put the site back every night.                         | Scheduled                               | Revert to Snapshot                                             | The snapshot, and the time                |
| **Teamwork**                            |                                                                                    |                                         |                                                                |                                           |
| **Feedback to Slack**                   | New comments on the site are posted where your team talks.                         | Comment Added                           | Post to Slack or Teams                                         | The channel                               |
| **Feedback Addressed**                  | You hear when the last comment is dealt with.                                      | All Threads Resolved                    | Notify                                                         | Who to tell                               |
| **Tell Them It's Sorted**               | When a comment is resolved, the team is told, with a link.                         | Thread Resolved                         | Notify                                                         | Who to tell                               |
| **Put Jobs on the Plan**                | A job given to someone in a comment becomes a card.                                | Action Assigned                         | Create a Card in a Plan                                        | The plan, its board and column            |
| **Tell Me When a Job Is Done**          | You hear as soon as a job from a comment is ticked off.                            | Action Done                             | Notify                                                         | Who to tell                               |
| **Welcome New Editors**                 | Anyone who joins to edit gets an email on how you like things done.                | Someone Joined                          | If Who Did It is an Editor, Send Email                         | The words                                 |
| **Access Requests to Slack**            | When someone asks to edit, your channel sees it.                                   | Access Requested                        | Post to Slack or Teams                                         | The channel                               |
| **Tell Me When an Agent Edits**         | Know when an AI agent has changed the site.                                        | Agent Made Changes                      | Send Email                                                     | Nothing                                   |
| **Keep Notes on Each Version**          | Every snapshot adds a dated page to a document, ready for your notes.              | Snapshot Taken                          | Add a Tab to a Document                                        | The document and its template             |

- **Everything a site's rules can do is in one of them.** Every trigger and every step a site offers is used by at
  least one template, and a test that walks the kinds fails when one is not, so a kind added later brings its template.
- **Gone from the first gallery**, each with its reason. Rules people made from one keep running.

  | Was                                  | Why                                                                                   |
  | ------------------------------------ | ------------------------------------------------------------------------------------- |
  | **Ready for Build**                  | it hands a design to a developer; for a site that moment is Publish When Approved     |
  | **Tell Slack When This Changes**     | it posted about edits nobody can see yet; Share What's New says it once they are live |
  | **Put an Offer Up and Take It Down** | it is part of Sale or Offer, whose window can show a section too                      |
  | **Weekly Summary by Email**          | renamed Weekly Site Summary, and the same template                                    |

- **Words from the plan are asked about.** Update From a Plan asks a person before the page changes, and Put It Back
  takes the words down a day later, so a page never says Sold Out for good because someone forgot.
- **Keep Notes on Each Version adds the page, not the notes.** A tab is added to a document from a template of that
  document's app, and nothing can be written on it, so a summary made for it would be thrown away.

### What a site can't use

Tab Added and Tab Removed can't happen on a site of one tab, and Publish a Site is another app's way in to this one. None
is in a site's pickers, its agents' rule format or Describe a Rule. A rule already saved with one still loads, reads
and can be saved again.

### Which come first

The gallery opens on three for the kind of site it is, read from the template it was made from
([Site templates](../030-site/site-templates.md) "Categories"):

| Kind of site      | First                           | Second                              | Third                           |
| ----------------- | ------------------------------- | ----------------------------------- | ------------------------------- |
| Food & Drink      | Closed for the Holidays         | Email Me Each Enquiry               | Update From a Plan              |
| Local Services    | Email Me Each Enquiry           | Make Each Enquiry a Card            | Follow Up if Nobody Has Replied |
| Health & Wellness | Closed for the Holidays         | Email Me Each Enquiry               | Follow Up if Nobody Has Replied |
| Shops & Makers    | Sale or Offer                   | Closed for the Holidays             | Update From a Plan              |
| Creative          | Email Me Each Enquiry           | Publish When Approved               | Feedback to Slack               |
| Business          | Publish When Approved           | Republish When an Article Changes   | Right Person for Each Enquiry   |
| Events            | Event Finished                  | Email Me Each Enquiry               | Share What's New                |
| Community         | Event Finished                  | Share What's New                    | Welcome New Editors             |
| Property & Travel | Follow Up if Nobody Has Replied | Summer Opening Hours                | Email Me Each Enquiry           |
| Personal          | Email Me Each Enquiry           | Remind Me About Unpublished Changes | Is This Still Current?          |
| No template       | Tell Me When It's Live          | Publish Every Friday                | Email Me Each Enquiry           |

- The heading names the site's own template: **Suggested for a Bakery**. With none, or one since gone, it is
  **A Good Start**.
- One that is on already gives its place to the next in its group, then to any other. It is known by what the rule
  does, or by its name.
- Email Me Each Enquiry is left out of the three while the site has no form.

### Offered where it helps

Four places offer two or three templates beside what they are about, in a small quiet block. Each opens that template,
and nothing behind it. One that is on is never offered, so a block empties as it is used and then goes; there is no
button to dismiss it. Only who may make rules sees one, and its code loads only when it shows.

| Place                                        | Offers                                                                                                                     | While                                                  |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| The **Publish panel**, **Let It Run Itself** | Closed for the Holidays from October to December (else the site's own first), Publish Every Friday, Tell Me When It's Live | the site is live, nothing waits, warns or is on a date |
| A Contact form's **Where Answers Go**        | Follow Up if Nobody Has Replied, Right Person for Each Enquiry                                                             | it sends somewhere and nothing is wrong                |
| **Connect Content**, **More It Can Do**      | Update From a Plan, Share What's New                                                                                       | something is connected                                 |
| The **Dashboard**, **Let It Run Itself**     | the site's own three                                                                                                       | it is live                                             |

With all three of its own on, the Dashboard's card says how many rules look after the site, which runs next and when
("Next: Publish Every Friday, tomorrow at 17:00"), with **See Rules**.

## Steps in other apps

Every step of the platform's [Steps in other apps](../../../../liveworkspace/docs/specs/018-automations/automations.md#steps-in-other-apps) is in this site's Add a Step, under **In Other Apps**:
Create a Card in a Plan, Write a Page in a Knowledgebase, Post in a Space, Add a Tab to a Document and Notify. Each
acts as the rule's author, with their rights alone, through the target app's own door; lost access pauses the rule,
and a chain stops after 3 hops or on a rule it already ran. Their values are this site's own, as every step's.

**As a target**, a site takes **Publish a Site**: another app's rule publishes it exactly as Publish Site does, with the
rights of that rule's author alone, checked by the index and again by the site. The site's History names the rule. In
the picker, sites with the same name each show their address, or "Not published yet".

Share What's New, Keep a Record of Each Month, Put Jobs on the Plan, Keep Notes on Each Version and the ones that
notify are [templates](#templates) that use them.

## Agents

`list_rules` and `change_rules` in the MCP server and `rule` in the CLI, as the platform spec says
([Agents](../../../../liveworkspace/docs/specs/018-automations/automations.md#agents)); the tools' contract is
[MCP server §4.9e](../015-api/mcp-server.md#49e-automations-rules-list_rules-and-change_rules). Its own kind (Agent Made Changes) is in the format. A rule saved naming one of the fork's kinds still reads and runs: the kind is an alias for the site it stands for (`siteStartOf`), shown by that site's name, and never listed.

- **What an API token may do**: list rules and the Audit Trail (a read-only token too), and add, change, turn on and
  off, duplicate, delete, test and run them when its person is an Editor of the whole site. It never saves a rule
  holding Revert to Snapshot, never makes or reads an Incoming Webhook's secret, and adds no connection.
- **Templates**: `list_rules` with `templates: true` lists the thirty-five, each with its group, its sentence and what it
  asks; `change_rules`' `start {template, answers?, name?}` adds one as an ordinary rule. In the CLI, `rule templates`
  and `rule start`. One that needs an answer and has none is refused with what to answer.
- **Naming**: a rule by its id or exact name; a tab and a person by id or name; `test` and `run` take the tab a
  run is about where the trigger is about one.
- **Refusals**: those the routes answer, in words with the next call to make, and a rule or tab it cannot name,
  each with what was applied before it.

## The screen

The platform's screen, as every item's is ([ui.md](../../../../liveworkspace/docs/specs/018-automations/blueprints/ui.md)),
over this app's kinds, with pictures of its own in the pickers:

| Kind                          | Picture                                                         | Panel                                    |
| ----------------------------- | --------------------------------------------------------------- | ---------------------------------------- |
| **Agent Made Changes**        | an agent's cursor dragging a block into a frame, with a sparkle | the tab (Any Tab or one)                 |
| **Site Published**            | a page rising onto a globe                                      | none                                     |
| **Publish Failed**            | a page stopped at a barrier, the live one untouched             | none                                     |
| **Connected Content Changed** | an article's line redrawn, then the page's                      | what changes (Anything Connected or one) |
| **Changes Waiting**           | three waiting marks and a calendar                              | the days and the time                    |
| **Contact Form Answered**     | a form's button pressed, and its words dropping into a tray     | the form (Any Form or one)               |

- The Templates gallery is the platform's
  [suggesting gallery](../../../../liveworkspace/docs/specs/018-automations/automations.md#a-gallery-that-suggests)
  over the [table above](#templates): three for this kind of site, then the six groups. Search reads "closed",
  "holiday" and "Christmas" alike. Words it knows a site can't do yet (Instagram, WhatsApp and the like) are answered
  with that, and a way to describe the rule.
- Closed for the Holidays, Sale or Offer and Summer Opening Hours open the
  [timed changes window](../040-publishing/timed-changes.md), with the page in it. Each is named after its template
  there, and **Open in Builder** is beside Turn On. A section that is hidden may be shown for the same dates. Closed
  for the Holidays starts on Christmas, the closure most sites have; its words follow the dates.
- Event Finished and Update From a Plan pick their words by pressing them on the page, in the same picker. Event Finished
  starts on a button that books, buys or signs up, where the site has one.
- The Audit Trail has no Tab column: a site is one tab, so no run is about one of several.
- Which AI ([ai-keys.md "In the apps"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#in-the-apps)): Describe a Rule runs on the key of the space the site is in, when it has one and the person is in that space, else built-in AI, and its dialog shows the source line with Try an Example above the box; Summarise with AI always runs on built-in AI, and its panel says so.
- Describe a Rule's examples are four of the templates: "Say we're closed over Christmas", "Email me each enquiry",
  "Publish every Friday at five" and "Remind me if nobody replies in 2 days". Sent as it is, an example opens its
  template's own rule, with no AI asked; changed by a word, it is drafted. A drafted closure opens in Closed for the
  Holidays, to check before it is turned on.
- The empty state's **How Rules Work** opens the help centre's Automations article (`/help/tools/automations`).

## Shortcuts

Four places offer the rule a person is likely to want beside the button it is about. Each writes an **ordinary rule**
through the ordinary route: it is listed in Automations, where it can be changed, turned off or deleted. No rule is
marked as a shortcut's. A place finds its rule again by **what the rule does**; one edited into something else is no
longer its own, and the place then offers a new one, or, where the rule still does that and more, **Open Rule**.

| Place                                                         | Offers                                                                                               | The rule                                                                                        |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| The **Publish panel**'s arrow                                 | **Publish Later**, **Publish on a Schedule**, **Closed for the Holidays**, **Change Part of a Page** | On a Date, or Scheduled → Publish Site; or a [timed change](../040-publishing/timed-changes.md) |
| **Connect Content**, and a connected section's **From** group | **Republish When This Changes**                                                                      | Connected Content Changed (this source) → Publish Site                                          |
| A Contact form's **Where Answers Go**                         | **Email**, **Plan** and Add Another Place ([Enquiries](../040-publishing/enquiries.md))              | Contact Form Answered (this form) → a step for each place                                       |
| A section's **Visibility** group                              | **Show Between Dates**                                                                               | On a Date (with an end) → Show the section, live by itself                                      |

- **Only an Editor of the whole site, signed in, sees them.** A guest sees Sign In where they do now; an Offline site
  offers Sync Site; a Participant and a Viewer see none.
- **The Publish panel.** The primary button keeps its one press; a small arrow beside it opens Publish Later ("Once, on
  a day you pick"), Publish on a Schedule ("Every week, when something is new"), Closed for the Holidays, Change Part of a Page and Automations ("Every rule on this
  site"). Each of the first two opens a form with an answer already chosen, saying "Everything changed by then goes
  live together, finished or not." Once on, one line in the foot says when it publishes next, with Change, Turn Off
  and Open Rule. A day that has gone leaves the foot, and the next Publish Later sets that rule again rather than adding
  one. The arrow is there only while the site is live: a rule never makes a first publish, nor puts one back.
- **Every stopped publish shows until one goes live.** The panel keeps the last stop of each rule, another app's
  included, so two that stopped at the same moment are both there. The foot's own Publish Later and schedule each say
  their stop in their own line. Any other is one more line under them, with the rule's name. From two others on they
  fold into one line, "3 other publishes were stopped", which opens to a list that scrolls inside the foot, so the
  foot never grows past it. A stop is no longer shown once its rule is deleted or turned off, or once a one-time
  publish has been given a new day: each is somebody's answer to it.
- **A one-time publish whose time has passed is never turned on as it is.** A Publish Later that is off, or paused
  because its author lost access or it kept failing, can't run once its day has gone. Its line says so in place of
  Take Over Rule, Resume or Turn On, and offers **Pick a New Time** (Publish Later's form on tomorrow, and the rule is
  then this person's and on) and **Publish Now**. Nothing is ever published late by itself. A section's dates in the
  same state offer **Set New Dates**. One turned off after its publish was stopped says its publish was stopped, not
  that it was off.
- **Connected content.** "Visitors see an edit within a few minutes. Edits close together make one publish." and "It
  sends your other waiting changes too." The switch is the whole setting, so what it offers besides is **Open Rule**.
  Changing the section's source takes its rule along, once nothing else on the site shows the old one.
- **Show Between Dates.** From and Until, each a day and a time; Until may be empty. With From still to come, the
  section is hidden as the dates are set ("It stays hidden until then. Visitors stop seeing it once you next
  publish."), and stays faded on the canvas with a tag saying when it shows. Removing the
  dates deletes the rule and leaves the section as it stands.
- **States.** Each place says its rule's state with an icon, words and one thing to press, never colour alone:

| State              | Says                                                                                                               | Offers                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| On                 | when it runs next, or what it waits for                                                                            | Change, Turn Off, Open Rule  |
| Turned off         | "Off: would publish every Friday at 17:00", "Nothing goes out by itself."                                          | Turn On, Open Rule           |
| Its time passed    | "Set for Thursday 14 January at 09:00, which has passed", why it didn't run, "Your changes are still waiting."     | Pick a New Time, Publish Now |
| Paused             | "Paused after 10 failures in a row", "Nothing goes out by itself until you resume it."                             | Resume, See Why              |
| Author lost access | "Paused: <name> can't edit this site now", "A rule publishes as whoever made it. Take it over and it runs as you." | Take Over Rule               |
| Stopped            | "Friday's publish was stopped", the reason, "The live site is as it was."                                          | Show Me or Publish Now       |
| Nothing to publish | "Last Friday was skipped: nothing new to publish."                                                                 | Change, Turn Off             |
| Month's runs used  | "This month's automation runs are used", "It starts again on 1 February. Publishing by hand still works."          | Upgrade                      |

**It keeps up by itself.** When a rule, another person or an assistant publishes, or one is stopped, every open editor's
panel and button say so at once, and its rules' lines with them ([Publishing](../040-publishing/publishing.md#an-open-editor-keeps-up)).

On a phone every form is a bottom sheet with its buttons in reach of a thumb, and Publish with its arrow has a row of
its own.

## Runs and loops

- **One publish by a rule is one automation run**, and one with nothing new is free. A message or an email in the same
  rule costs what it does everywhere. When the month's runs are used, rules wait until the first of the next month and
  say so; publishing by hand is never counted and always works.
- **No loops.** A rule never hears its own publish; no rule runs twice in one chain, on this site or across apps; a
  chain stops after 3 hops across apps and 5 rules deep. A page a site's rule wrote into something the site shows
  carries its chain back, so it can't set the site publishing again.
- **Test Rule** publishes nothing and changes nothing: it says what would have gone, and to which address.

## Where a rule's change shows

A snapshot a rule took, and the safety snapshot its revert takes first, read "Automation · <rule>" in Snapshots, as
the platform's do. A rule's publish reads "Automation: <rule>" in the Publish panel's History. livesites's rules write no
comment and name no version, so there is no other line to read.

## Unsubscribing

The link in a rule's email to a typed-in address opens `/email-optout?d=<siteId>&t=<token>`: what unsubscribing
does and one **Unsubscribe** button, which posts to the api's door. Opening the page sends nothing, so a mail
scanner that follows links unsubscribes nobody.

## Telemetry

Category `Document` (the category every product's dashboard shares for its item), the platform's event names
([Telemetry](../017-telemetry/telemetry.md)). The editor sends `UI·Opened` `Automations` (and `AutomationsOffline`,
`AutomationsSignIn` for the gates, `AutomationDescribe`, `AutomationTemplate.<id>`, and `PublishLater`,
`PublishSchedule`, `SectionDates`, `ClosedForHolidays`, `ChangePart` and `Enquiries` as a shortcut's form opens), and under `Document`: Created
`AutomationRule` / `AutomationDraft` / `AutomationSecret`, Changed and Copied `AutomationSecret`, Toggled
`AutomationOn` / `AutomationOff`, Deleted `AutomationRule`, Tested `AutomationRule` and Ran `AutomationManual` (Run
Rule). The room's counts go out as `Document·Ran`, one batch a wake.
