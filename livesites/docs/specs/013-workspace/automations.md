# Automations

Rules a design runs on its own: when something happens, if some conditions hold, then do these steps. The feature is
the platform's, built once and the same in every app: [Automations](../../../../liveworkspace/docs/specs/018-automations/automations.md) holds what a rule is, where rules live
and run, the limits, who may do what, the shared triggers, conditions, steps and values, Connections, Test Rule and
Run Rule. This spec holds only what this app adds.

## Where it is

**Automations** in the footer's **Tools** menu, in the Automate group, where Webhooks was. Webhooks is gone as a tool
of its own: the addresses a rule posts to are **Connections**, a tab of the Automations screen
([Connections](../../../../liveworkspace/docs/specs/018-automations/automations.md#connections)).

## Share roles

| Role                                      | Automations                                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Editor** of the whole design, signed in | Everything: rules, Run Rule, Test Rule, the Audit Trail, Connections                                                |
| Editor through a link to one tab          | No Automations row; the routes answer 403 `automations_need_editor`, a rule's summary too (it names the other tabs) |
| **Participant**, **Viewer**               | No Automations row; a rule's changes read "Automation · <rule>"                                                     |
| A guest (an Editor link, signed out)      | The row opens to **Sign In**                                                                                        |
| An API token of an Editor                 | Lists, adds, changes, tests and runs rules; no secrets, connections or Revert to Snapshot                           |

A design kept **Offline** offers **Sync Design** first: it has no rules until it is stored.

## Triggers of its own

Beside the shared ones (Scheduled, Run by Hand, Incoming Webhook, Tab Added, Tab Removed, Edited, Then Quiet, Not
Edited For, Snapshot Taken, Someone Joined, Access Requested, and the comment and action triggers):

| Trigger                | Starts when                                       | Picks            |
| ---------------------- | ------------------------------------------------- | ---------------- |
| **Agent Made Changes** | an agent (an API token) changes the site of a tab | a tab (optional) |

**No Component Changed.** livedesign's Component Changed hears its library of main components, which a site has
none of: a site's components (Save as Component) live in its site and change with its tab, so that trigger would
never fire. livesites leaves it out of its kinds, its pickers, its templates and its agents' rule format (Work Tracker
review, 2026-12); a change to a site, a component's included, is heard by **Edited, Then Quiet** and, from an agent,
by **Agent Made Changes**. A token's write through the fork's component routes is still Agent Made Changes, with no
tab.

The [blueprint](blueprints/automations.md) holds how livesites wires the platform's engine and mounts its screen.

## Steps of its own

None. A site has one tab (the [site editor](../004-interface-design/site-editor.md#one-site-one-tab)), so the
platform's **Add a Tab from a Template** is not offered (`tabTemplates: false` in its kinds): not in the step picker,
the templates or the agents' rule format.

A rule saved before (the fork offered the step) still holding one is the platform's
[step an app no longer offers](../../../../liveworkspace/docs/specs/018-automations/automations.md#a-step-an-app-no-longer-offers):
livesites lists `add_tab` in its kinds' `unavailableSteps`, named **Add a Tab from a Template**, with the reason "A
site has one page tree in one tab, so a rule can't add a tab. Remove this step." The rule loads and reads as any
other; its step's card says **Not Available** with that reason; a run skips the step and ends Skipped with it once
the rest is done; and saving the rule again is refused, on that step, until it is removed or changed.

## Values of its own

None: every value a rule reads is the platform's.

## Templates

| Template                         | Rule                                                                                   |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| **Feedback to Slack**            | Comment Added → Post to Slack "{{person}} on {{tab.name}}: {{comment}}"                |
| **Feedback Addressed**           | All Threads Resolved → Send Email to the owner                                         |
| **Ready for Build**              | Run by Hand → Take Snapshot "Handoff {{now.date}}" → Post to Slack with `{{item.url}}` |
| **Tell Slack When This Changes** | Edited, Then Quiet (30 minutes) → Post to Slack                                        |
| **Snapshot Every Friday**        | Weekly on Friday at 17:00 → Take Snapshot "Week of {{now.date}}"                       |
| **Weekly Summary by Email**      | Weekly on Friday at 16:00 → Summarise with AI → Send Email with `{{summary}}`          |
| **Tell Me When an Agent Edits**  | Agent Made Changes → Send Email to the owner                                           |
| **Is This Still Current?**       | Not Edited For 90 days → Send Email to the owner                                       |
| **Access Requests to Slack**     | Access Requested → Post to Slack                                                       |

Each Post to Slack leaves its connection to pick; nothing else is left to the person.

## Steps in other apps

Every step of the platform's [Steps in other apps](../../../../liveworkspace/docs/specs/018-automations/automations.md#steps-in-other-apps) is in this design's Add a Step, under **In Other Apps**:
Create a Card in a Plan, Write a Page in a Knowledgebase, Post in a Space, Add a Tab to a Document and Notify. Each
acts as the rule's author, with their rights alone, through the target app's own door; lost access pauses the rule,
and a chain stops after 3 hops or on a rule it already ran. Their values are this design's own, as every step's.

**As a target**, a design takes no step yet: livesites is a source only.

No starter of its own uses them yet.

## Agents

`list_rules` and `change_rules` in the MCP server and `rule` in the CLI, as the platform spec says
([Agents](../../../../liveworkspace/docs/specs/018-automations/automations.md#agents)); the tools' contract is
[MCP server §4.9e](../015-api/mcp-server.md#49e-automations-rules-list_rules-and-change_rules). Its own kind (Agent Made Changes) is in the format. A rule saved naming one of the fork's kinds still reads and runs: the kind is an alias for the site it stands for (`siteStartOf`), shown by that site's name, and never listed.

- **What an API token may do**: list rules and the Audit Trail (a read-only token too), and add, change, turn on and
  off, duplicate, delete, test and run them when its person is an Editor of the whole design. It never saves a rule
  holding Revert to Snapshot, never makes or reads an Incoming Webhook's secret, and adds no connection.
- **Naming**: a rule by its id or exact name; a tab and a person by id or name; `test` and `run` take the tab a
  run is about where the trigger is about one.
- **Refusals**: those the routes answer, in words with the next call to make, and a rule or tab it cannot name,
  each with what was applied before it.

## The screen

The platform's screen, as every item's is ([ui.md](../../../../liveworkspace/docs/specs/018-automations/blueprints/ui.md)),
over this app's kinds, with pictures of its own in the pickers:

| Kind                   | Picture                                                         | Panel                    |
| ---------------------- | --------------------------------------------------------------- | ------------------------ |
| **Agent Made Changes** | an agent's cursor dragging a block into a frame, with a sparkle | the tab (Any Tab or one) |

- The Templates gallery holds the table above in four sections: **Feedback and Handoff** (Feedback to Slack, Feedback
  Addressed, Ready for Build), **Stay in the Loop** (Tell Slack When This Changes, Weekly Summary by Email, Access
  Requests to Slack), **Keep It Safe** (Snapshot Every Friday, Is This Still Current?) and **Agents** (Tell Me
  When an Agent Edits).
- Which AI ([ai-keys.md "In the apps"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#in-the-apps)): Describe a Rule runs on the person's own key, or the design's team's, when one applies, else built-in AI, and its dialog shows the source line with Try an Example above the box; Summarise with AI always runs on built-in AI, and its panel says so.
- Describe a Rule offers examples a design fits ("Email me when an agent changes the site", "Every Friday
  at 5, take a snapshot and email me", "Post every new comment to Slack").
- The empty state's **How Rules Work** opens the help centre's Automations article (`/help/tools/automations`).

## Where a rule's change shows

A snapshot a rule took, and the safety snapshot its revert takes first, read "Automation · <rule>" in Snapshots, as
the platform's do. livesites's rules write no comment and name no version, so
there is no other line to read.

## Unsubscribing

The link in a rule's email to a typed-in address opens `/email-optout?d=<designId>&t=<token>`: what unsubscribing
does and one **Unsubscribe** button, which posts to the api's door. Opening the page sends nothing, so a mail
scanner that follows links unsubscribes nobody.

## Telemetry

Category `Document` (the category every product's dashboard shares for its item), the platform's event names
([Telemetry](../017-telemetry/telemetry.md)). The editor sends `UI·Opened` `Automations` (and `AutomationsOffline`,
`AutomationsSignIn` for the gates, `AutomationDescribe`, `AutomationTemplate.<id>`), and under `Document`: Created
`AutomationRule` / `AutomationDraft` / `AutomationSecret`, Changed and Copied `AutomationSecret`, Toggled
`AutomationOn` / `AutomationOff`, Deleted `AutomationRule`, Tested `AutomationRule` and Ran `AutomationManual` (Run
Rule). The room's counts go out as `Document·Ran`, one batch a wake.
