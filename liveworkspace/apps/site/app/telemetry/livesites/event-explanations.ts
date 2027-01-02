// What each telemetry event means, in plain words, for the public dashboard
// (docs/specs/017-telemetry/telemetry.md). Pure data behind `eventExplanation` (event-explanation.ts):
//
//  - EXACT: one sentence per `Category|Action|Type` (Type empty for an event
//    sent with no type). Checked first.
//  - BY_ACTION: one sentence per `Category|Action` that fits any type, for a
//    type with no exact entry and no pattern (a new one, or a computed one).
//  - API_OPERATIONS: the plain phrase for each operation an `Error·Api` type
//    names (`Http403.SaveTab` is "saving a tab's contents").
//
// Written for a curious reader, not an engineer: what the person did, in the
// words the product shows them, plus the counting rule when it is not simply
// once per action. `event-explanation.test.ts` checks every event the code
// can send gets a real sentence, free of code names and jargon.

import { SEND_TO_PLAN_BY_ACTION, SEND_TO_PLAN_EXACT } from '../_shared/send-to-plan-metrics';
import { SEND_TO_KNOWLEDGE_PICKER_EXACT } from '../_shared/send-to-knowledge-metrics';
import { SEND_TO_EXACT } from '../_shared/send-to-metrics';
import { SEND_TO_DIAGRAM_EXACT } from '../_shared/send-to-diagram-metrics';
import { SUGGESTIONS_SWITCH_EXACT } from '../_shared/suggestion-metrics';
import { ITEM_CALL_EXACT } from '../_shared/item-call-metrics';
import {
  SNAPSHOT_BY_ACTION,
  WALKTHROUGH_BY_ACTION,
  WALKTHROUGH_EXACT,
} from '../_shared/snapshot-walkthrough-metrics';
import { LIBRARY_BY_ACTION, LIBRARY_EXACT } from '../_shared/library-metrics';
import { COMMUNITY_CATEGORIES, COMMUNITY_REPORT_REASONS } from '@livesites/api-schema';

// One sentence per Community category, read off the closed list so a new one reads by its own label the day it ships.
const perCommunityCategory = (action: string, sentence: (label: string) => string) =>
  Object.fromEntries(
    COMMUNITY_CATEGORIES.map((c) => [`Community|${action}|${c.type}`, sentence(c.label)]),
  );

export const EXACT: Readonly<Record<string, string>> = {
  ...SEND_TO_PLAN_EXACT,
  ...SEND_TO_KNOWLEDGE_PICKER_EXACT,
  ...SEND_TO_EXACT,
  ...SEND_TO_DIAGRAM_EXACT,
  ...SUGGESTIONS_SWITCH_EXACT,
  ...ITEM_CALL_EXACT,
  ...WALKTHROUGH_EXACT,
  ...LIBRARY_EXACT,
  'Action|Changed|Edited':
    "Someone edited the details of an action assigned to an element, without changing who it's assigned to.",
  'Action|Changed|Reassigned':
    'Someone changed who an action assigned to an element is assigned to.',
  'Action|Created|EmailOff':
    'Someone assigned an action to a teammate, or to themselves, on an element, without sending an email.',
  'Action|Created|EmailOn':
    'Someone assigned an action to a teammate on an element and chose to email them about it.',
  'Action|Deleted|': 'Someone removed an assigned action from an element.',
  'Action|Moved|SiteToTeam':
    "While assigning an action to someone, the site was moved into that person's team so they'd have access to it.",
  'Action|Opened|': 'Someone opened the popover for an action already assigned to an element.',
  'Action|Resolved|': 'Someone marked an assigned action as done.',
  'Action|Resolved|WontDo':
    "Someone closed an assigned action as Won't Do: decided against, closed without being done.",
  'Action|Unresolved|': 'Someone reopened an assigned action that had been marked done.',
  'Activity|Changed|All':
    "Someone showed every row of the Explorer's Inbox again, from the filter bar over its list.",
  'Activity|Changed|MyActions':
    "Someone filtered the Explorer's Inbox to My Actions: the actions and cards assigned to them.",
  'Activity|Changed|AssignedByMe':
    "Someone filtered the Explorer's Inbox to Assigned by Me: the work they handed to others.",
  'Activity|Changed|Comments':
    "Someone filtered the Explorer's Inbox to Comments: mentions, threads on their items and replies.",
  'Activity|Changed|FormResponses':
    "Someone filtered the Explorer's Inbox to Form Responses: forms with responses they haven't seen.",
  'Activity|Added|Reply':
    "Someone replied to a comment thread from the Explorer's Inbox reading pane, without opening the item.",
  'Activity|Resolved|Thread':
    "Someone resolved a comment thread from the Explorer's Inbox reading pane.",
  'Activity|Resolved|Action':
    "Someone marked an assigned action done from the Explorer's Inbox, in the editor's panel beside it.",
  'Activity|Resolved|Card': "Someone marked a Plan card done from the Explorer's Inbox.",
  'Activity|Loaded|Retry':
    'Someone clicked "Try again" after the Explorer\'s Inbox failed to load, retrying the read.',
  'Activity|Opened|':
    "Someone opened the Explorer's Inbox, which lists open actions assigned to them, actions they assigned to others, and comment threads they're in. Counted once per visit, not on every re-fetch.",
  'Activity|Selected|Action':
    "Someone clicked an action row in the Explorer's Inbox, jumping to the element it's assigned on.",
  'Activity|Selected|Thread':
    "Someone clicked a comment-thread row in the Explorer's Inbox, jumping to the element it's on.",
  'Canvas|Used|FollowMe':
    "Someone pinned their canvas to a peer's viewport, following their pan, zoom, and tab until they take it back.",
  'Canvas|Zoomed|DoubleTap':
    'Someone double-tapped the canvas with a finger to zoom in on that spot.',
  'Canvas|Zoomed|Fit': 'Someone tapped "Fit to screen".',
  'Canvas|Zoomed|In': 'Someone tapped the zoom-in button.',
  'Canvas|Zoomed|Out': 'Someone tapped the zoom-out button.',
  'Canvas|Zoomed|Preset':
    'Someone jumped straight to a preset zoom level from the zoom-percentage popover.',
  'Comment|Added|': 'A comment was added to an element thread.',
  'Comment|Deleted|': 'A comment was removed from a thread.',
  'Comment|Opened|': 'Someone opened the comment popover on an element.',
  'Comment|Mentioned|': 'A comment was sent that @-mentioned at least one teammate.',
  'Comment|Resolved|': 'A comment thread was marked resolved.',
  'Comment|Unresolved|': 'A resolved comment thread was reopened.',
  'Document|Created|Cloud': 'A brand-new site was created.',
  'Document|Created|Offline': 'A brand-new site was created.',
  'Document|Deleted|': 'A site was deleted.',
  'Document|Created|SiteContactPlan':
    "Someone made a liveplanner plan for a Contact section's answers from Where Answers Go.",
  // Automations (docs/specs/013-workspace/automations.md "Telemetry", in the livesites folder).
  'Document|Created|AutomationRule':
    'Someone saved a new automation rule on the Automations screen.',
  'Document|Created|AutomationDraft':
    'Someone opened a rule Describe a Rule drafted in the rule builder, unsaved and off until they save it.',
  'Document|Created|AutomationSecret':
    'Someone made the secret for an Incoming Webhook automation rule, so another tool can start it.',
  'Document|Changed|AutomationSecret':
    "Someone regenerated an Incoming Webhook rule's secret, which stops the old one at once.",
  'Document|Copied|AutomationSecret':
    "Someone copied an Incoming Webhook rule's new secret from the field that shows it once.",
  'Document|Toggled|AutomationOn': 'Someone turned an automation rule on.',
  'Document|Toggled|AutomationOff': 'Someone turned an automation rule off.',
  'Document|Deleted|AutomationRule': 'Someone deleted an automation rule.',
  'Document|Tested|AutomationRule':
    'Someone tried an automation rule with Test, which shows what it would do and changes nothing.',
  'Document|Ran|AutomationManual':
    'Someone ran a Run by Hand automation rule from the Automations screen.',
  'Document|Toggled|AutomationTakenOver':
    'Someone took over a rule paused on lost access: it now runs as them, and is on again.',
  'UI|Opened|AiSourceSettings':
    'Someone pressed Setup Key, Change or Fix Key on an AI feature’s source line, opening Settings › AI.',
  'UI|Added|AiSourceKey':
    'Someone added an AI key of their own in Settings › AI after opening it from an AI feature on built-in AI.',
  'UI|Used|AskAi': 'Someone asked Ask AI a question about the open site.',
  'UI|Opened|AskAiSources': 'Someone opened the sources of an Ask AI answer.',
  'UI|Opened|AskAiSource': 'Someone went from an Ask AI source to its place in the site.',
  'UI|Used|AskAiCopy': 'Someone copied an Ask AI answer.',
  'UI|Changed|AskAiBuiltIn': 'Someone switched Ask AI to built-in AI.',
  'UI|Changed|AskAiKey': 'Someone switched Ask AI to the space’s own AI key.',
  'UI|Opened|Automations': 'Someone opened the Automations screen from the Tools menu.',
  'UI|Opened|AutomationsOffline':
    'Someone opened Automations on a site kept Offline, which asks them to sync it first.',
  'UI|Opened|AutomationsSignIn':
    'Someone opened Automations without signing in, which asks them to sign in first.',
  'UI|Opened|AutomationDescribe':
    'Someone opened Describe a Rule on the Automations screen, to draft a rule from words with AI.',
  'UI|Opened|Enquiries':
    'Someone opened Enquiries, the list of what visitors sent with a site’s Contact forms.',
  'Document|Exported|Enquiries': 'Someone downloaded a site’s enquiries as a CSV file.',
  'UI|Opened|PublishLater':
    'Someone opened Publish Later from the arrow beside Publish, to publish once on a day they pick.',
  'UI|Opened|PublishSchedule':
    'Someone opened Publish on a Schedule from the arrow beside Publish, to publish every week.',
  'UI|Opened|SectionDates':
    'Someone opened Show Between Dates in a section’s settings, to put it up and take it down by itself.',
  'Document|Duplicated|Copy': 'A site was duplicated into a new one.',
  'Document|Joined|Edit':
    'Someone came into a site through an edit-role share link. Counted once per person per site, not on every revisit.',
  'Document|Joined|Participate':
    'Someone came into a site through a Participant share link. Counted once per person per site, not on every revisit.',
  'Document|Loaded|':
    'A site was opened, counted on every open (including a page refresh and the first open of a site just created).',
  'Document|Moved|SavedToCloud':
    'Someone synced a site kept Offline to their account, turning it into a cloud site kept on the server.',
  'Document|Moved|TakenOffline':
    'Someone took a site offline, moving it out of their account into this browser only.',
  'Document|Redone|': 'Someone hit Redo on a site edit.',
  'Document|Removed|ShareLink':
    "Someone revoked a share link from a site's Share dialog, so it stops working.",
  'Document|Renamed|': 'A site was renamed.',
  'Document|Shared|Edit': 'Someone generated an edit-role share link for a site.',
  'Document|Shared|ExpiryWeek':
    'Someone set a share link to expire after a week, when creating it.',
  'Document|Shared|Extended':
    'Someone re-armed an expiring share link for another full round of its original lifetime.',
  'Document|Shared|Participate':
    'Someone generated a Participant share link: people take part and write without reshaping the board.',
  'Document|Shared|PasswordCleared': "Someone removed the password from a site's share link.",
  'Document|Shared|PasswordSet': "Someone set a password on a site's share link.",
  'Document|Shared|View': 'Someone generated a view-role share link for a site.',
  'Document|Undone|': 'Someone hit Undo on a site edit.',
  'Document|Used|Multiplayer':
    'A site was open with at least one other person live in the room, counted once per site per visit. The one event that counts collaboration happening rather than being offered.',
  'Element|Moved|SitePageInside':
    "Someone moved a site's page inside another page in the Pages sidebar; its address and its pages' moved with it.",
  'Element|Moved|SitePageOut':
    "Someone moved a site's page out of the page it was inside, in the Pages sidebar; its address moved up a level.",
  'Element|Searched|Image':
    "Someone searched for openly licensed pictures in the image picker's Search tab.",
  'Email|Sent|SiteJoined':
    "An email went out to a site's owner after someone opened it for the first time through a share link.",
  'Email|Sent|FirstShare': "An email went out marking someone's first time sharing a site.",
  'Email|Sent|Milestone':
    'An email went out congratulating someone on reaching a design-count milestone.',
  'Email|Sent|TeamInviteReminder1':
    'A reminder went out about a team invite nobody had answered, a day after it was sent.',
  'Email|Sent|TeamInviteReminder2':
    'A reminder went out about a team invite nobody had answered, a week after it was sent.',
  'Email|Sent|TeamInviteReminder3':
    'The last reminder went out about a team invite nobody had answered, three weeks after it was sent.',
  'Email|Sent|Week1': 'The one-week onboarding email went out.',
  'Email|Sent|Week2': 'The two-week onboarding email went out.',
  'Email|Sent|Welcome': 'The welcome email went out just after someone signed up.',
  'Error|Api|Internal':
    'A livesites server crashed while handling a request. No longer recorded in this bare form; a crash like this now also records which endpoint or tool broke.',
  'Error|Api|Network.SendEmail':
    "An email (a welcome message, an invite, a notification) couldn't be sent, because the email provider couldn't be reached at all.",
  'Error|Client|RealtimeResync':
    'The editor noticed it had missed updates during a live session and refetched the site to catch back up. This is the editor recovering on its own, not a crash.',
  'Error|Client|StaleChunkReload':
    'A tab still running an earlier build of the editor asked for a piece of code the last deploy removed, and loaded the page in full instead of crashing. The editor recovering on its own after a deploy, not a crash.',
  'Error|Client|Uncaught':
    'A part of the editor or help centre crashed with an error nothing in the code caught. No longer recorded in this bare form; a crash like this now also records which page it happened on and what kind of error it was.',
  'Error|Client|UnhandledRejection':
    'A background task failed and nothing in the code handled the failure. No longer recorded in this bare form; a failure like this now also records which page it happened on and what kind of error it was.',
  'Error|Warning|SiteLoad.Slow':
    'A site took more than 10 seconds to load, so the opening screen offered Refresh.',
  'Error|Warning|SiteLoad.AutoReload':
    'A site load hit its 30-second limit and the page reloaded itself once to try a fresh start.',
  'Error|Warning|SiteLoad.Late':
    'A site finished loading after its 30-second limit had already shown the error screen; the editor replaced it.',
  'Error|Warning|OfflineStore.Unavailable':
    "The browser's local database did not open in time, so the load carried on without checking for Offline Mode sites.",
  'Error|Warning|SessionToken.TimedOut':
    "A signed-in browser's session did not hand out a token within 10 seconds, so the request gave up instead of waiting forever.",
  'Error|Warning|SessionToken.Unreachable':
    'A signed-in browser had no token to send because its last ask for one got no answer it could read (the service unreachable, or the network not back yet), not because the session ended.',
  'Folder|Created|': 'A new folder was created in the site explorer.',
  'Folder|Created|Team': 'A new folder was created in the site explorer.',
  'Folder|Deleted|': 'A folder was deleted (contained sites move to the top level).',
  'Folder|Deleted|Team': 'A folder was deleted (contained sites move to the top level).',
  'Folder|Moved|': 'A folder was re-parented under another folder (or the root).',
  'Folder|Moved|Team': 'A folder was re-parented under another folder (or the root).',
  'Folder|Renamed|': 'A folder was renamed.',
  'Folder|Renamed|Tab': 'A tab folder was renamed.',
  'Folder|Renamed|Team': 'A folder was renamed.',
  'Help|Searched|NoResults':
    'Someone searched the help centre and found no matching article: a direct list of articles worth writing. The search words are never recorded.',
  'Help|Searched|Results':
    'Someone searched the help centre and got at least one matching article. Counted once per finished search; the search words are never recorded.',
  'Home|Loaded|Retry': 'Someone pressed "Try again" after Home failed to load.',
  'Home|Loaded|Stalled':
    "The Explorer couldn't learn who the person is in time (the account didn't answer) and showed Try Again instead of its placeholders.",
  'Home|Opened|Group':
    "Someone expanded a summary of several people's work on one site in Home's What Happened, to see every action.",
  'Home|Opened|Landing':
    'Someone arrived at the Explorer with Home as the very section that loaded.',
  'Home|Opened|Nav': 'Someone went to Home from another section of the Explorer.',
  'UI|Selected|Sidebar.TrashDropSite':
    "Someone dragged a site onto the Trash row in the Explorer's sidebar, moving it to the Trash.",
  'UI|Selected|Sidebar.TrashDropFolder':
    "Someone dragged one of their folders onto the Trash row in the Explorer's sidebar to delete it.",
  'Home|Opened|Welcome':
    'Someone with no sites yet saw the first-run Home, with its blanks and popular templates to start from.',
  'Home|Selected|Welcome.AllTemplates':
    'Someone with no sites yet followed Browse All Templates from the first-run Home.',
  'Home|Selected|Welcome.Blank':
    'Someone with no sites yet started a blank from the first-run Home.',
  'Home|Selected|Welcome.Search':
    'Someone with no sites yet searched the templates from the field at the top of the first-run Home.',
  'Home|Selected|Welcome.SignIn':
    'Someone signed out with no sites followed Sign In from the first-run Home, to find their work.',
  'Home|Selected|Welcome.StartBlank':
    'Someone with no sites yet started a blank diagram from the field at the top of the first-run Home.',
  'Home|Selected|Welcome.Template':
    'Someone with no sites yet started a popular template from the first-run Home.',
  'Home|Selected|Hero.Designs':
    'Someone followed the sites pill at the top of Home to their own space.',
  'Home|Selected|Hero.Inbox': 'Someone followed the Inbox pill at the top of Home to their Inbox.',
  'Home|Selected|Hero.NewSite':
    'Someone started a new site from the New site button in the search field at the top of Home.',
  'Home|Selected|MostUsed':
    "Someone opened a site from Home's Most Used, the ones they used on the most days.",
  'Home|Selected|Recent':
    "Someone opened a site from Home's Recent, the ones they used most recently.",
  'Home|Selected|SeeMore': "Someone followed See More from Home's Recent to the Recent page.",
  'Home|Selected|JumpBackIn.MostUsed':
    "Someone opened a site from Home's Most Used and Recent that was among the ones they used on the most days (Jump Back In's name, before November 2026).",
  'Home|Selected|JumpBackIn.Recent':
    "Someone opened a site from Home's Most Used and Recent that was among the ones they used most recently (Jump Back In's name, before November 2026).",
  'Home|Selected|JumpBackIn.SeeMore':
    "Someone followed See More from Home's Recent to the Recent page (Jump Back In's name, before November 2026).",
  'Home|Selected|WhatHappened':
    "Someone opened a site from Home's What Happened, which lists what other people did to their sites.",
  'Agent|Viewed|Overview': 'An agent or a script read a site at a glance: one line per tab.',
  'Agent|Viewed|Outline': 'An agent or a script read a tab as an outline, one line per element.',
  'Agent|Viewed|Graph': 'An agent or a script read what connects to what on a tab.',
  'Agent|Viewed|Layout': 'An agent or a script read where things sit on a tab.',
  'Agent|Viewed|Comments': 'An agent or a script read the open comment threads on a tab.',
  'Agent|Viewed|Show': 'An agent or a script read one element in full.',
  'Agent|Viewed|Find': 'An agent or a script searched a tab for some text.',
  'Agent|Viewed|Lint':
    'An agent or a script checked how a tab is drawn: overlaps, crossings, hidden arrows.',
  'Agent|Opened|Toast':
    "Somebody pressed Show on the toast an agent's change raised, to see what it touched.",
  ...perCommunityCategory(
    'Shared',
    (label) => `Someone shared a site to the Community, under ${label}.`,
  ),
  ...perCommunityCategory(
    'Changed',
    (label) => `Someone saved changes to their Community post, now listed under ${label}.`,
  ),
  'Community|Removed|Post':
    'Someone took their own post down from the Community, with Remove From Community in the Share dialog.',
  'Community|Opened|Post': "Someone opened a post's own page in the Community.",
  'Community|Liked|Post': 'Someone liked a post in the Community.',
  'Community|Unliked|Post': 'Someone took back a like they had given a post in the Community.',
  'Community|Published|MyWork':
    'Someone published a site from their own space to the Community for the first time.',
  'Community|Published|SharedSpace':
    "Someone published a site from a team, or from somebody else's own space they are in, to the Community for the first time.",
  'Community|Copied|Post':
    'Someone pressed Make a Copy on a Community post, to start their own site from it.',
  'Community|Copied|StartWith':
    "Someone chose a Community post among the template start's tiles, to start their own site from it.",
  ...Object.fromEntries(
    COMMUNITY_REPORT_REASONS.map((r) => [
      `Community|Reported|${r.type}`,
      `Someone reported a post in the Community, giving ${r.label} as the reason.`,
    ]),
  ),
  'Community|Searched|Query':
    'Someone searched the Community gallery. Counted once per search, never what they typed.',
  'Community|Selected|Category': 'Someone filtered the Community gallery to one category.',
  'Community|Selected|Tag': 'Someone filtered the Community gallery to one tag. Never which tag.',
  'Community|Selected|Sort':
    'Someone changed how the Community gallery is sorted: newest, most loved or most copied.',
  'Community|Selected|Mine':
    'Someone turned on My Shares, to see the sites they shared to the Community and how they are doing.',
  'Mcp|Used|CreateSite': 'An AI tool connected over MCP created a new site.',
  'Mcp|Used|FindSites': "An AI tool connected over MCP searched for one of the user's sites.",
  'Mcp|Used|ReadSite': "An AI tool connected over MCP read a site's contents.",
  'Mcp|Used|ListSiteLayouts':
    'An AI tool connected over MCP read what a kind of section’s layouts hold.',
  'Mcp|Used|RenameSite': 'An AI tool connected over MCP renamed a site.',
  'Mcp|Used|StyleSite': 'An AI tool connected over MCP changed a site’s theme, font or finish.',
  'Mcp|Used|ShareSite': 'An AI tool connected over MCP generated a share link for a site.',
  'Mcp|Used|UpdateSite': "An AI tool connected over MCP updated a tab's content in a site.",
  'Page|View|/': 'Someone visited the marketing homepage.',
  'Page|View|/site':
    "Someone opened a site in the editor. Every site's page counts under this same path, with no site-specific detail recorded.",
  'Page|View|/explorer': 'Someone opened the Explorer, landing on its default section.',
  'Page|View|/explorer/home': "Someone opened the Explorer's Home, its landing section.",
  'Page|View|/explorer/activity':
    "Someone opened the Explorer's old Activity address, which now opens the Inbox. The Inbox was once called Activity; its visits count under /explorer/inbox.",
  'Page|View|/explorer/inbox': "Someone navigated to the Explorer's Inbox.",
  'Page|View|/explorer/shared': "Someone navigated to the Explorer's Shared with You section.",
  'Page|View|/explorer/timeline': "Someone navigated to the Explorer's Timeline.",
  'Page|View|/features/foundations':
    "Someone visited the marketing site's Foundations features page.",
  'Page|View|/features/simple': "Someone visited the marketing site's Simple features page.",
  'Page|View|/help/canvas/links': 'Someone opened the help centre\'s "Learn about links" article.',
  'Page|View|/new': 'Someone opened the New Site wizard.',
  'Page|View|/sign-in': 'Someone opened the sign-in page.',
  'Page|View|/telemetry': 'Someone opened the public telemetry dashboard.',
  'Participant|Created|':
    'Someone visited livesites for the first time in this browser, and a new anonymous guest identity was created for them. Counted once per browser, ever.',
  'Participant|Returned|Anonymous':
    'A returning guest (not signed in) reopened the app on a later day, counted once per day.',
  'Participant|Returned|Authenticated':
    'A returning signed-in user reopened the app on a later day, counted once per day.',
  'Search|Opened|': 'The global search panel was opened.',
  'Search|Searched|':
    'A query was typed into search. Counted once per session, not on every keystroke.',
  'Search|Selected|Element': 'Someone picked an element match from the global search results.',
  'Session|Deleted|Account':
    'Someone permanently deleted their account and its data, after typing their email address to confirm.',
  'Session|Opened|Embed':
    'A read-only embedded copy of a site was loaded on an outside page (for example an iframe in a wiki or a doc). Counted once per rendered embed.',
  'Session|Opened|Workbench': 'A site opened inside a developer tool’s frame, signed in.',
  'Session|Opened|WorkbenchWorkspace':
    'The Explorer opened inside a developer tool’s frame, signed in.',
  'Session|SignedIn|': 'A visitor just signed in to their account.',
  'Session|SignedOut|': 'A visitor just signed out.',
  'Session|SignedUp|': 'A visitor just created an account.',
  'Tab|Created|': 'A new tab was added to a site.',
  'Tab|Deleted|': 'A tab was removed from a site.',
  'Tab|Loaded|':
    "A tab's content was fetched for viewing (the first tab when a site opens, then each tab switched to).",
  'Tab|Opened|SideBySideDrag':
    'Someone dragged a tab to the right edge of the screen to open it beside the tab they were editing.',
  'Tab|Opened|SideBySideMenu': "Someone opened a tab side by side from the tab's menu.",
  // Connected tabs (liveworkspace/docs/specs/004-index/connected-tabs.md), sent by the shared workbench code.
  'Tab|Added|Connected':
    'Someone connected a file from a liveworkspace app to this site as a tab, one way.',
  'Tab|Added|ConnectedBoth':
    'Someone connected a file to this site both ways, so each file gained a tab opening the other.',
  'Tab|Added|ConnectedAgain':
    'Someone mended a connected tab that opened nothing with Connect Again.',
  'Tab|Opened|Connected': 'Someone opened the file a connected tab stands for.',
  'Tab|Selected|SideBySideClick':
    'Someone clicked into the other side by side pane, moving the editor (its toolbars and panels) there.',
  'Tab|Selected|SideBySideHover':
    'Someone rested the pointer on the other side by side pane, and the editor followed it there.',
  'Tab|Closed|SideBySide': 'Someone closed the side by side pane, going back to one tab.',
  'Team|Added|Document': "A site was added to a team's shared library.",
  'Team|Added|Member':
    'An admin invited someone to a team by email. This counts invitations sent, not accepted: that is Joined.',
  'Team|Changed|': "Someone updated a team's name or organisation in its settings.",
  'Team|Changed|Role': "An admin changed a team member's role between Admin and Member.",
  'Team|Created|': 'Someone created a new team.',
  'Team|Declined|Invite':
    'Someone turned down a team invite. Read against Joined: the two are the accept rate on an invitation.',
  'Team|Declined|Email':
    "Someone turned down a team invite from the email's Decline link, without signing in.",
  'Team|Deleted|': 'An admin deleted a team.',
  'Team|Joined|': 'Someone accepted a team invite, by email or by invite link.',
  'Team|Moved|Document':
    "A site already in a team's shared library was moved: re-foldered within the team, moved to a different team, or taken back to somebody's own space.",
  'Team|Removed|Document': 'An admin removed a member who had joined the team.',
  'Team|Removed|Link': "A team's shareable invite link was turned off.",
  'Team|Removed|Rejected':
    'An admin cleared a declined or expired team invite from the member list.',
  'Team|Removed|Self': 'Someone left a team they had joined.',
  'Team|Shared|Link':
    "An admin turned on a team's shareable invite link, so anyone who has it can ask to join.",
  'Timeline|Changed|Calendar':
    "Someone switched the Explorer's Timeline from list view to calendar view.",
  'Timeline|Changed|List':
    "Someone switched the Explorer's Timeline from calendar view to list view.",
  'Timeline|Loaded|More':
    'Someone clicked "Show More" at the bottom of the Timeline, loading the next page of history.',
  'Timeline|Loaded|Retry':
    'Someone clicked "Try again" after the Timeline failed to load, retrying the read.',
  'Timeline|Opened|Landing':
    'Someone arrived at the Explorer with the Timeline as the very section that loaded.',
  'Timeline|Opened|Menu':
    'Someone opened the ⋯ menu on a Timeline card or on a collapsed run of cards.',
  'Timeline|Opened|Nav':
    "Someone went to the Timeline from elsewhere in the Explorer: its sidebar row, or Home's See Timeline link.",
  'Timeline|Opened|Card': "Someone opened a site from its card on the Explorer's Timeline.",
  'Timeline|Opened|Stack':
    'Someone expanded a collapsed run of similar Timeline entries (like "12 sites renamed") into its individual cards.',
  'Timeline|Removed|Entry': 'Someone removed a single entry from their Timeline feed.',
  'Timeline|Removed|Stack':
    'Someone removed every entry in a collapsed run from their Timeline feed at once, from its ⋯ menu.',
  'Timeline|Selected|Everyone':
    "Someone switched the Timeline's filter to show everyone's activity, not just their own.",
  'Timeline|Selected|Others':
    "Someone switched the Timeline's filter to show only other people's activity, hiding their own.",
  'Trash|Opened|Settings': 'Someone opened the Trash from Settings, under Account.',
  'Explorer|Selected|Text':
    'Someone typed words into the Explorer search to narrow a list of sites.',
  'Explorer|Selected|OpensIn':
    'Someone filtered an Explorer list by the editor mode sites open in (Diagram or Draw).',
  'Explorer|Selected|Template':
    'Someone filtered an Explorer list by the template family sites were made from (Retrospective, Kanban).',
  'Explorer|Selected|MadeBy': 'Someone filtered an Explorer list to the sites an AI made.',
  'Explorer|Selected|Edited': 'Someone filtered an Explorer list by when sites were last edited.',
  'Explorer|Selected|People':
    'Someone filtered an Explorer list by who owns the sites (Me or Others).',
  'Explorer|Created|Tag':
    'Someone made a tag, a coloured label for grouping their sites, from the tag picker or the Tags page.',
  'Explorer|Added|Tag': 'Someone put one of their tags on a site.',
  'Explorer|Removed|Tag': 'Someone took one of their tags off a site.',
  'Explorer|Renamed|Tag': 'Someone renamed one of their tags.',
  'Explorer|Changed|TagColour': 'Someone changed the colour of one of their tags.',
  'Explorer|Deleted|Tag':
    'Someone deleted one of their tags, which takes it off every site it was on.',
  'Explorer|Selected|Space':
    'Someone filtered an aggregate Explorer list by where sites live (their own space, Shared With Me, a team).',
  'Token|Created|MCP':
    'An AI tool was connected to the account over MCP, which creates an API token for it to use.',
  'Token|Created|Manual':
    'Someone created a new personal API token by hand, from the API Tokens category in Settings.',
  'Token|Linked|Workbench': 'A token’s owner allowed a developer tool to open their sites.',
  'Token|Removed|': 'Someone revoked an API token.',
  'UI|Changed|PanelOpacity':
    'Someone adjusted how see-through the panels are, on the Panel Opacity slider in Settings > Editor.',
  'UI|Changed|UiScale':
    'Someone made the panels, the toolbar and the bottom-right buttons bigger or smaller together, on the UI Scale slider in Settings > Appearance.',
  'UI|Changed|UiScalePanels':
    'Someone made just the panels bigger or smaller, on the Panel Scale slider under UI Scale in Settings > Appearance.',
  'UI|Changed|UiScaleToolbar':
    'Someone made just the toolbar bigger or smaller, on the Toolbar Scale slider under UI Scale in Settings > Appearance.',
  'UI|Changed|UiScaleCornerButtons':
    'Someone made just the bottom-right buttons (undo, layers, theme, zoom) bigger or smaller, on the Corner Buttons Scale slider under UI Scale in Settings > Appearance.',
  'UI|Changed|ToolbarCategory':
    'Someone opened a category in the palette strip across the top of the canvas: a category on the category bar.',
  'UI|Closed|SignInBanner':
    'Someone dismissed the guest sign-in banner. An earlier version of this event, before it recorded which surface (the editor or the Explorer) showed the banner. No longer recorded.',
  'UI|Closed|SignInBannerEditor':
    'Someone closed the guest sign-in toast (the sign-in banner before November 2026) in the editor.',
  'UI|Closed|SignInBannerExplorer':
    'Someone dismissed the guest sign-in banner shown in the Explorer.',
  'UI|Closed|Welcome': 'Someone dismissed the first-run welcome modal.',
  'UI|Cleared|BrowserRepair':
    "Someone used Repair This Browser on a failed site load: livesites's settings and caches in that browser were cleared and the page reloaded.",
  'UI|Cleared|BrowserRepair.Help':
    "Someone used Repair This Browser from the help centre's Repair page, clearing livesites's settings and caches in that browser.",
  'UI|Copied|Diagnostics':
    'Someone copied the diagnostics report from a failed site load, to send to support.',
  'UI|Copied|Diagnostics.Help':
    "Someone copied the browser diagnostics report from the help centre's Repair page.",
  'UI|Copied|EmbedCode':
    "Someone copied an embed URL or an iframe snippet from the Share dialog's Embed menu.",
  'UI|Copied|LiveImage':
    "Someone copied a live-updating image URL from the Share dialog's Live Image menu.",
  'UI|Copied|ShareLink': 'Someone copied a share link to the clipboard.',
  'UI|Copied|TeamInviteLink': "Someone copied a team's shareable invite link to their clipboard.",
  'UI|Ended|ShareTourCompleted': "Someone reached the end of the Share dialog's Show Me tour.",
  'UI|Ended|ShareTourSkipped': "Someone left the Share dialog's Show Me tour before its end.",
  'UI|Opened|ActionSignInNudge':
    'A signed-out visitor opened the "Assign action" dialog and saw the sign-in nudge, since a guest can only assign work to themself. Counted once per dialog open.',
  'UI|Opened|Collaborate': 'Someone opened the Collaborate panel from its bottom-bar button.',
  'UI|Opened|Collaborators':
    "Someone opened the Collaborators dialog, either from a tab's presence stack or from a command.",
  'UI|Opened|Settings': 'Someone opened the Settings dialog.',
  'UI|Opened|SettingsAccessibility':
    'Someone opened the Accessibility category in the Settings dialog.',
  'UI|Opened|SettingsAccount': 'Someone opened the Account category in the Settings dialog.',
  'UI|Opened|SettingsAppearance': 'Someone opened the Appearance category in the Settings dialog.',
  'UI|Opened|SettingsControls': 'Someone opened the Controls category in the Settings dialog.',
  'UI|Opened|SettingsEditor': 'Someone opened the Editor category in the Settings dialog.',
  'UI|Opened|SettingsKeyboard': 'Someone opened the Keyboard category in the Settings dialog.',
  'UI|Opened|SettingsNotifications':
    'Someone opened the Notifications category in the Settings dialog.',
  'UI|Opened|SettingsPanels': 'Someone opened the Panels category in the Settings dialog.',
  'UI|Opened|SettingsPrivacy': 'Someone opened the Privacy category in the Settings dialog.',
  'UI|Opened|SettingsTours': 'Someone opened the Getting Started category in the Settings dialog.',
  'UI|Opened|SettingsTokens': 'Someone opened the API Tokens category in the Settings dialog.',
  'UI|Opened|Share': 'Someone opened the Share dialog.',
  'UI|Opened|Shortcuts': 'Someone opened the keyboard-shortcuts dialog.',
  'UI|Opened|SignInReasons':
    'Someone clicked "Learn More" on the guest sign-in banner to read why they should sign in. An earlier version of this event, before it recorded which surface (the editor or the Explorer) showed the banner. No longer recorded.',
  'UI|Opened|SignInReasonsEditor':
    'Someone clicked "Learn More" on the guest sign-in banner shown in the editor, opening the reasons-to-sign-in card.',
  'UI|Opened|SignInReasonsExplorer':
    'Someone clicked "Learn More" on the guest sign-in banner shown in the Explorer, opening the reasons-to-sign-in card.',
  'UI|Opened|PhoneApps':
    'On a phone, someone opened the Apps drawer from the menu card (Explorer, Call, Share, Inbox and the account).',
  'UI|Opened|ToolbarExplorer':
    'In the Toolbar panel layout, someone clicked the top-left menu button to open the Explorer as a popover.',
  'UI|Opened|NewVersionPrompt':
    'An open editor learned the server now serves a newer site format and offered "A new version of livesites is ready".',
  'UI|Used|NewVersionPrompt':
    'Someone pressed Reload on the new version prompt; the editor reloads once their changes are saved.',
  'UI|Opened|activity':
    "Someone opened the help article about the Explorer's Inbox, from a help link or a search result.",
  'UI|Opened|api-tokens':
    'Someone opened the help article about API tokens, from a help link or a search result.',
  'UI|Opened|changing-theme':
    "Someone opened the help article about changing a tab's theme, from the Theme tab of the look-and-feel dialog or a search result.",
  'UI|Opened|choosing-fonts':
    'Someone opened the help article about choosing fonts, from the Font tab of the look-and-feel dialog or a search result.',
  'UI|Opened|connect-ai-mcp':
    'Someone opened the help article about connecting AI tools to the editor, from the AI panel or a search result.',
  'UI|Opened|image-gallery':
    'Someone opened the help article about the Image Gallery, from a help link or a search result.',
  'UI|Opened|import-tabs':
    'Someone opened the help article about importing tabs, from the Import Tab dialog or a search result.',
  'UI|Opened|minimap':
    'Someone opened the help article about the minimap, from a help link or a search result.',
  'UI|Opened|palette':
    'Someone opened the help article about the Palette, from a help link or a search result.',
  'UI|Opened|recent':
    "Someone opened the help article about the Explorer's Recent section, from a help link or a search result.",
  'UI|Opened|your-first-diagram':
    'Someone opened the help article about building their first diagram, from the empty-canvas banner or a search result.',
  // The Inbox was once the Activity row (docs/specs/013-workspace/explorer-structure.md#telemetry).
  'UI|Selected|Sidebar.Activity':
    "Someone picked the Activity row in the Explorer's sidebar, the row since renamed Inbox. No longer recorded: the row now counts as Inbox.",
  'UI|Selected|ExplorerPanel.Activity':
    "Someone picked the Activity row in the editor's Explorer panel, the row since renamed Inbox. No longer recorded: the row now counts as Inbox.",
  'UI|Selected|LiveImageTab':
    "Someone picked a specific tab from the dropdown in the Share dialog's Live Image menu, pointing the live-updating image at that tab instead of the default.",
  'UI|Selected|SignInBanner':
    'Someone clicked "Sign in" on the guest sign-in banner. An earlier version of this event, before it recorded which surface (the editor or the Explorer) showed the banner. No longer recorded.',
  'UI|Selected|SignInBannerEditor':
    'Someone pressed Sign In on the guest sign-in toast (the sign-in banner before November 2026) in the editor.',
  'UI|Selected|SignInBannerExplorer':
    'Someone clicked "Sign in" on the guest sign-in banner shown in the Explorer.',
  'UI|Started|ShareTour':
    'Someone pressed Show Me in the Share dialog, starting its tour of issuing and managing passes.',
  'UI|Toggled|Dark': "Someone set the editor's appearance to Dark.",
  'UI|Toggled|ExplorerViewCard':
    'Someone switched the Explorer to Card view, showing a large preview of each site.',
  'UI|Toggled|ExplorerViewDetails':
    'Someone switched the Explorer to Details view, a sortable table of type, comments, access, size and dates.',
  'UI|Toggled|ExplorerViewList':
    'Someone switched the Explorer to List view, showing sites as compact rows.',
  'UI|Toggled|Light': "Someone set the editor's appearance to Light.",
  'UI|Toggled|MiddleMousePanOff':
    'Someone turned off panning the canvas by holding the middle mouse button, in Settings > Controls.',
  'UI|Toggled|MiddleMousePanOn':
    'Someone turned on panning the canvas by holding the middle mouse button, in Settings > Controls.',
  'UI|Toggled|DockButtonNamesOff':
    'Someone turned off Button Labels in Settings > Appearance, so the bottom-right buttons show icons alone on a wide desktop.',
  'UI|Toggled|DockButtonNamesOn':
    'Someone turned Button Labels back on in Settings > Appearance, naming the bottom-right buttons beside their icons on a wide desktop.',
  'UI|Toggled|AutoOpenExplorerOff':
    'Someone turned off Automatically Open Explorer in Settings > Explorer, so the homepage shows again when they open it.',
  'UI|Toggled|AutoOpenExplorerOn':
    'Someone turned on Automatically Open Explorer in Settings > Explorer, so opening the homepage while signed in takes them straight to their Explorer.',
  'UI|Toggled|HomeBannerOff':
    "Someone hid Explorer Home's banner, from its close button or Settings > Explorer. Home then opens on its page header.",
  'UI|Toggled|HomeBannerOn':
    "Someone turned Explorer Home's banner back on, in Settings > Explorer.",
  'UI|Toggled|NotificationsOff':
    'Someone turned off in-editor toast notifications, in Settings > Notifications.',
  'UI|Toggled|NotificationsOn':
    'Someone turned on in-editor toast notifications, in Settings > Notifications.',
  'UI|Toggled|NotifyActionAssignedOff':
    'Someone turned off the email that arrives when a teammate assigns them an action, in Settings > Notifications.',
  'UI|Toggled|NotifyActionAssignedOn':
    'Someone turned on the email that arrives when a teammate assigns them an action, in Settings > Notifications.',
  'UI|Toggled|NotifyMentionsOff':
    'Someone turned off the email that arrives when a teammate @-mentions them in a comment, in Settings > Notifications.',
  'UI|Toggled|NotifyMentionsOn':
    'Someone turned on the email that arrives when a teammate @-mentions them in a comment, in Settings > Notifications.',
  'UI|Toggled|NotifyCommentsOff':
    'Someone turned off the email that arrives when someone comments on a site they own, in Settings > Notifications.',
  'UI|Toggled|NotifyCommentsOn':
    'Someone turned on the email that arrives when someone comments on a site they own, in Settings > Notifications.',
  'UI|Toggled|NotifySiteJoinOff':
    'Someone turned off the email that arrives when a new person opens one of their shared sites, in Settings > Notifications.',
  'UI|Toggled|NotifySiteJoinOn':
    'Someone turned on the email that arrives when a new person opens one of their shared sites, in Settings > Notifications.',
  'UI|Toggled|NotifyInviteResponseOff':
    'Someone turned off the email that arrives when a team invite they sent is accepted or declined, in Settings > Notifications.',
  'UI|Toggled|NotifyInviteResponseOn':
    'Someone turned on the email that arrives when a team invite they sent is accepted or declined, in Settings > Notifications.',
  'UI|Toggled|NotifyMilestonesOff':
    'Someone turned off milestone emails, in Settings > Notifications.',
  'UI|Toggled|NotifyMilestonesOn':
    'Someone turned on milestone emails, in Settings > Notifications.',
  'UI|Toggled|NotifyTipsOff':
    'Someone turned off the occasional tips-and-check-in emails, in Settings > Notifications.',
  'UI|Toggled|NotifyTipsOn':
    'Someone turned on the occasional tips-and-check-in emails, in Settings > Notifications.',
  'UI|Toggled|PatternExport':
    "Someone turned on painting the tab's background pattern into an exported image.",
  'UI|Toggled|ReduceMotionOff': 'Someone turned off reduced motion, in Settings > Accessibility.',
  'UI|Toggled|ReduceMotionOn': 'Someone turned on reduced motion, in Settings > Accessibility.',
  'UI|Toggled|HideCursorsOff':
    "Someone turned off Hide Participant Cursors, in Settings > Collaborate or the Collaborators window, so other people's cursors show on their screen again.",
  'UI|Toggled|HideCursorsOn':
    "Someone turned on Hide Participant Cursors, in Settings > Collaborate or the Collaborators window, so other people's cursors stop showing on their screen.",
  'UI|Toggled|ShortcutsOff': 'Someone turned off keyboard shortcuts, in Settings > Keyboard.',
  'UI|Toggled|ShortcutsOn': 'Someone turned on keyboard shortcuts, in Settings > Keyboard.',
  'UI|Toggled|System': "Someone set the editor's appearance to follow the system.",
  'UI|Toggled|TelemetryOff':
    'Someone opted out of sending anonymous usage events, in Settings > Privacy.',
  'UI|Toggled|TelemetryOn':
    'Someone opted in to sending anonymous usage events, in Settings > Privacy.',
  'UI|Toggled|LandscapeBarsOff':
    'Someone folded the header and the tab bar away again from the handle on a phone held sideways, giving the canvas the whole screen.',
  'UI|Toggled|LandscapeBarsOn':
    'Someone showed the header and the tab bar from the handle on a phone held sideways, where they fold away so the canvas fills the screen.',
  'UI|Toggled|ZenModeOff': "Someone turned off zen mode, restoring the editor's chrome.",
  'UI|Toggled|ZenModeOn':
    "Someone turned on zen mode, hiding the editor's chrome for a distraction-free canvas.",
  'UI|Used|TemplateLink':
    'Someone landed on the New Site page through a link that skips the wizard and goes straight into a specific template.',
  'Document|Shared|ExpiryMonth':
    'Someone set a share link to expire after a month, when making it.',
  'Document|Shared|ExpirySixMonths':
    'Someone set a share link to expire after six months, when making it.',
  'Document|Shared|TabScoped': 'Someone made a share link that opens on one tab only.',
  'Document|Shared|Rescoped': 'Someone changed which tab an existing share link opens on.',
  'Document|Joined|View':
    'Someone came into a site through a view-only share link. Counted once per person per site, not on every revisit.',
  'Folder|Changed|Kind':
    'Someone chose a default folder: where new sites land when they pick no place.',
  'Folder|Changed|Template':
    'Someone chose a default folder for one template family: where new sites from it land.',
  'Folder|Cleared|Kind':
    'Someone cleared a default folder, so new sites land in their own space again.',
  'Folder|Cleared|Template':
    "Someone cleared a template family's default folder, so its new sites land in their own space again.",
  'Trash|Deleted|Personal':
    'Someone deleted one of their own sites in the Trash for good, before its time was up.',
  'Trash|Deleted|Team':
    "Someone deleted a team's site in the Trash for good, before its time was up.",
  'Trash|Cleared|Personal': 'Someone emptied their own Trash, deleting every site in it for good.',
  'Trash|Cleared|Team': "Someone emptied a team's Trash, deleting every site in it for good.",
  'Trash|Restored|Personal':
    'Someone brought one of their own deleted sites back, putting it back where it was.',
  'Trash|Restored|Team':
    "Someone brought a team's deleted site back, putting it back where it was.",
  'Team|Added|Design': "A site was put into a team's shared library.",
  'Team|Moved|Design':
    'A site already in a team was moved on: to another team, or within the Explorer.',
  'Team|Removed|Design': "A site was taken out of a team, back to somebody's own space.",
  'Team|Removed|Member': 'An admin removed a member who had joined the team.',
  'Team|Removed|Invite': 'An admin withdrew a pending team invite.',
};

export const BY_ACTION: Readonly<Record<string, string>> = {
  ...SNAPSHOT_BY_ACTION,
  ...SEND_TO_PLAN_BY_ACTION,
  ...WALKTHROUGH_BY_ACTION,
  ...LIBRARY_BY_ACTION,
  'Community|Shared': 'Someone shared a site to the Community, the public gallery of sites.',
  'Community|Changed': 'A Community post changed: its owner edited the listing.',
  'Community|Removed': 'Someone took their own post down from the Community.',
  'Community|Opened': "Someone opened a post's own page in the Community.",
  'Community|Liked': 'Someone liked a post in the Community.',
  'Community|Unliked': 'Someone took back a like they had given a post in the Community.',
  'Community|Published':
    'Someone published a site to the Community for the first time, counted by where it was: their own space, or one they share.',
  'Community|Copied': 'Someone made their own copy of a Community post.',
  'Community|Reported': 'Someone reported a post in the Community.',
  'Community|Searched': 'Someone searched the Community gallery. Never what they typed.',
  'Community|Selected':
    'Someone narrowed or reordered the Community gallery: a category, a tag, a sort order or My Shares.',
  'Timing|Measured':
    'A key moment was timed: a site opening, a tab switch, a save, the live room connecting, or a page loading. Only the range it fell in is recorded, never the exact time.',
  'Intro|Opened':
    'Someone pressed to watch the intro video, from its card in the landing hero (Card) or a chapter (Chapter).',
  'Intro|Played': 'The intro video began playing after someone opened it.',
  'Intro|Selected': 'Someone jumped to a chapter of the intro video in its player.',
  'Intro|Ended': 'Someone watched the intro video through to its last frame.',
  'Intro|Closed': 'Someone shut the intro video after it started and before it ended.',
  'Intro|Refused': 'The intro video could not play (offline, or its file missing).',
  'Cta|Opened':
    'Someone followed a call to action on a public page (the landing page, a feature or comparison page, the help centre) and reached the New Site page.',
  'Cta|Created':
    'Someone who arrived from a call to action on a public page went on to create a site. Counted once per arrival.',
  'Action|Changed': 'Someone changed something about an action assigned to an element.',
  'Action|Created': 'Someone assigned an action to a teammate, or to themselves, on an element.',
  'Action|Deleted': 'Someone removed an assigned action from an element.',
  'Action|Moved': "A site was moved into a teammate's team while assigning them an action.",
  'Action|Opened': 'Someone opened the popover for an action already assigned to an element.',
  'Action|Resolved': 'Someone marked an assigned action as done.',
  'Action|Unresolved': 'Someone reopened an assigned action that had been marked done.',
  'Activity|Changed': "Someone changed the filter over the Explorer's Inbox.",
  'Activity|Added': "Someone replied from the Explorer's Inbox reading pane.",
  'Activity|Resolved':
    "Someone closed something from the Explorer's Inbox: a thread resolved, or an action marked done.",
  'Activity|Loaded':
    "Something happened while loading the Explorer's Inbox (the list of outstanding actions and comment threads).",
  'Activity|Opened': "Someone opened or interacted with the Explorer's Inbox.",
  'Activity|Selected': "Someone clicked a row in the Explorer's Inbox, jumping to what it's about.",
  'Canvas|Used': "Someone used a feature of the canvas, such as following a teammate's view.",
  'Canvas|Zoomed': 'Someone changed the zoom from the zoom controls.',
  'Comment|Added': 'A comment was added to an element thread.',
  'Comment|Deleted': 'A comment was removed from a thread.',
  'Comment|Opened': 'Someone opened the comment popover on an element.',
  'Comment|Mentioned': 'A comment was sent that @-mentioned at least one teammate.',
  'Comment|Resolved': 'A comment thread was marked resolved.',
  'Comment|Unresolved': 'A resolved comment thread was reopened.',
  'Document|Created': 'A brand-new site was created.',
  'Document|Changed': 'Someone changed part of a site, like an automation rule’s secret.',
  'Document|Copied': 'Someone copied something from a site, like a new webhook secret.',
  'Document|Toggled': 'Someone turned something in a site on or off, like an automation rule.',
  'Document|Tested': 'Someone tried an automation rule with Test, which changes nothing.',
  'Document|Ran': 'An automation rule ran in a site.',
  'Document|Deleted': 'A site was deleted.',
  'Document|Exported': 'Someone exported a tab, a selection or a page to a file or the clipboard.',
  'Document|Duplicated': 'A site was duplicated into a new one.',
  'Document|Joined':
    'Someone came into a site through a share link. Counted once per person per site, not on every revisit.',
  'Document|Loaded':
    'A site was opened, counted on every open (including a page refresh and the first open of a site just created).',
  'Document|Moved': 'A site was moved into (or out of) a folder.',
  'Document|Redone': 'Someone hit Redo on a site edit.',
  'Document|Removed':
    "Someone removed something from a site's sharing, such as revoking a share link.",
  'Document|Renamed': 'A site was renamed.',
  'Document|Shared':
    "Someone created or changed a site's share link: its role, how long it lasts, or its password.",
  'Document|Undone': 'Someone hit Undo on a site edit.',
  'Document|Used': 'A site was used in a particular way, such as with other people live in it.',
  'Element|Changed':
    'Someone changed a page or a section, such as which page is the home page or the layout of a section.',
  'Element|Deleted': 'Someone removed a page, a section or an item in one.',
  'Element|Duplicated': 'Someone duplicated a page, a section or an item in one.',
  'Element|Moved': "Someone moved something to another place in the site's structure.",
  'Element|Reordered':
    'Someone moved a page, a section or an item in one to a new place in the order.',
  'Element|Unlinked': "Someone disconnected a section from the other app's item it showed.",
  'Element|Searched': 'Someone searched for something to put in an element, such as a picture.',
  'Element|Added': 'Someone added something to a site, such as a page or a section.',
  'Email|Sent':
    'An automatic email went out: a welcome message, an onboarding nudge, a team invite, or a notification about activity on a site. The type names which one; it never says who received it.',
  'Error|Api':
    "A request to livesites's servers failed, or a server itself hit an error while handling one. The type says what kind of failure it was and which operation was being attempted; see the accompanying pattern for how to read it.",
  'Error|Client':
    "Something failed in a visitor's browser: a part of the editor or help centre crashed, or recovered on its own from a hiccup in live sync. The type says what happened and where; see the accompanying pattern for how to read it.",
  'Error|Warning':
    'A feature hit a soft limit and quietly fell back to a slower or more limited way of working, rather than failing outright.',
  'Folder|Created': 'A new folder was created in the site explorer.',
  'Folder|Deleted': 'A folder was deleted (contained sites move to the top level).',
  'Folder|Moved': 'A folder was re-parented under another folder (or the root).',
  'Folder|Renamed': 'A folder was renamed.',
  'Help|Changed':
    "Someone switched the help centre between one app's articles and All Apps, from the app switch or a search hint. The type says which scope they moved to.",
  'Help|Helpful':
    'Someone said a help-centre article was helpful, using the "Was this helpful?" control at the end of the article. The type is the article. Counted once per article per visit, using whichever answer the reader leaves the page on.',
  'Help|Searched':
    'Someone searched the help centre. Counted once per finished search; the search words are never recorded.',
  'Help|Unhelpful':
    'Someone said a help-centre article was not helpful, using the "Was this helpful?" control at the end of the article. Counted once per article per visit, using whichever answer the reader leaves the page on.',
  'Agent|Opened': "Somebody opened something an agent's change pointed them to.",
  'Agent|Viewed': 'An agent or a script read a site as text.',
  'Agent|Applied':
    'An agent changed a site or its look: through the MCP server, the CLI or the API.',
  'Agent|Present':
    'An agent showed itself on a tab, with what it is doing, through the MCP server, the CLI or the API.',
  'Agent|Reverted':
    "An agent's changeset was undone, from the editor's toast or another front door.",
  'Mcp|Used': 'An AI tool connected to livesites over MCP used one of its actions on a site.',
  'Cli|Used': 'Someone ran a livesites command from the command line, and it succeeded.',
  'Page|View':
    'Someone loaded or navigated to a page on the site. Counted once per distinct page, not on every scroll or in-page action.',
  'Participant|Created':
    'Someone visited livesites for the first time in this browser, and a new anonymous guest identity was created for them. Counted once per browser, ever.',
  'Participant|Judged':
    'Whether a new visitor is likely a person or a bot: an estimate, from what the browser says of itself and the request it came with. Only the answer is kept.',
  'Participant|Returned':
    'A returning visitor reopened the app on a later day than their first visit, counted once per day.',
  'Search|Opened': 'The global search panel was opened.',
  'Search|Searched':
    'A query was typed into search. Counted once per session, not on every keystroke.',
  'Search|Selected': "Someone picked a result from the editor's search.",
  'Session|Deleted': "Someone permanently deleted part of their account's data.",
  'Session|Opened': 'Someone opened a session-related surface in livesites.',
  'Session|SignedIn': 'A visitor just signed in to their account.',
  'Session|SignedOut': 'A visitor just signed out.',
  'Session|SignedUp': 'A visitor just created an account.',
  'Session|Attributed':
    'A sign-up, by the channel that first brought the browser here: a tagged link, the page it landed on, or the site that sent it.',
  'Tab|Added': 'Someone connected a file from a liveworkspace app to this site as a tab.',
  'Tab|Created': 'A new tab was added to a site.',
  'Tab|Deleted': 'A tab was removed from a site.',
  'Tab|Loaded':
    "A tab's content was fetched for viewing (the first tab when a site opens, then each tab switched to).",
  'Tab|Opened': 'Someone opened a tab beside the one they were editing (side by side).',
  'Tab|Selected':
    'Someone moved the editor to the other side by side pane, by a click or by resting the pointer there.',
  'Tab|Closed': 'Someone closed the side by side pane.',
  'Team|Added':
    'Something was added to a team: an invitation sent, or a site added to its shared library.',
  'Team|Changed': "Something about a team's settings, or a member's role, was changed.",
  'Team|Created': 'Someone created a new team.',
  'Team|Declined': 'Someone turned down a team invite.',
  'Team|Deleted': 'An admin deleted a team.',
  'Team|Joined': 'Someone accepted a team invite, by email or by invite link.',
  'Team|Moved': "A site already in a team's shared library was moved somewhere else.",
  'Team|Removed':
    'Someone was taken off a team, left one, or had a pending invite or the invite link withdrawn.',
  'Team|Shared': 'A team turned on a way for people to ask to join it.',
  'Home|Loaded': "More of Home's Timeline column loaded, or Home was read again after failing.",
  'Home|Opened': "Someone opened the Explorer's Home, or expanded a summary within it.",
  'Home|Selected': "Someone opened a site from one part of the Explorer's Home.",
  'Timeline|Changed': "Someone switched how the Explorer's Timeline displays its history.",
  'Timeline|Loaded':
    'The Timeline loaded more of its history, either the next page or a retry after a failed read.',
  'Timeline|Opened': 'Someone opened the Timeline, or a menu or collapsed group within it.',
  'Timeline|Removed': 'Someone removed one or more entries from their Timeline feed.',
  'Timeline|Selected':
    "Someone changed a Timeline filter: turned a category chip (such as Comments, Renames, or Sharing) off, or switched between seeing everyone's activity and just their own.",
  'Folder|Changed': 'Someone chose a default folder: where new sites land when they pick no place.',
  'Folder|Cleared': 'Someone cleared a default folder, so new sites land in their own space again.',
  'Trash|Opened':
    'Someone opened the Trash, where deleted sites wait for 7 days on Free or 30 on Pro.',
  'Explorer|Created': 'Someone made something in the Explorer (a tag).',
  'Explorer|Added': 'Someone put one of their tags on a site.',
  'Explorer|Removed': 'Someone took one of their tags off a site.',
  'Explorer|Renamed': 'Someone renamed one of their tags.',
  'Explorer|Changed': 'Someone changed one of their tags (its colour).',
  'Explorer|Deleted': 'Someone deleted one of their tags.',
  'Explorer|Selected':
    'Someone narrowed an Explorer list with a filter: a chip, a suggestion or a typed token. The type names which kind of filter, never what was picked.',
  'Trash|Cleared':
    'Someone emptied one group of their Trash (their own sites, a team, or this browser), deleting everything in it for good.',
  'Trash|Deleted': 'Someone deleted a site in the Trash for good, before its time was up.',
  'Trash|Restored':
    'Someone brought a deleted site back from the Trash, putting it back where it was.',
  'Token|Created': 'A new API token was created by hand.',
  'Token|Linked': 'A token’s owner allowed a developer tool to open their sites.',
  'Token|Removed': 'Someone revoked an API token.',
  'UI|Added': 'Someone added something in the editor, such as a slide.',
  'UI|Changed':
    "Someone changed a setting or a control's value somewhere in the editor: a Settings dialog row, a toolbar choice, or the screen size the site is shown at.",
  'UI|Cleared':
    "Someone cleared livesites's saved settings and caches in their browser (Repair This Browser); the value says where from.",
  'UI|Closed':
    'Someone closed or dismissed a banner, card, or presentation somewhere in the editor.',
  'UI|Copied':
    'Someone copied something to their clipboard from a Share or invite control, such as a share link, an embed snippet, a live image URL, or a team invite link.',
  'UI|Deleted': 'Someone deleted something from a tool in the editor, such as a past meeting.',
  'UI|Ended': 'The welcome tour finished, either completed in full or skipped partway through.',
  'UI|Opened':
    "Someone opened a dialog, panel, popover, or menu somewhere in the editor. A lowercase, hyphenated type is a help-centre article's address: someone clicked a help link, or a Help result in search, to read it.",
  'UI|Searched':
    'Someone typed into the search box of a section gallery, narrowing it to matching sections. Counted once per visit to the gallery, on the first keystroke.',
  'UI|Selected':
    'Someone picked an option from a dropdown, or clicked through on a banner, somewhere in the editor.',
  'UI|Started': 'Someone started a presentation or the welcome tour.',
  'UI|Toggled': 'Someone turned an editor setting on or off.',
  'UI|Used': 'Someone used a wizard-skipping entry point into a new site, or accepted an offer.',
};

export const API_OPERATIONS: Readonly<Record<string, string>> = {
  AcceptTeamInvite: 'accepting a team invite',
  AddTab: 'adding a tab to a site, from an AI tool connected over MCP',
  AppendChangeLog: "recording an entry in a site's since-removed change history",
  CopySite: 'duplicating a site',
  CreateCustomTheme: 'saving a new custom theme',
  CreateSite: 'creating a new site',
  CreateFolder: 'creating a folder',
  CreateShareLink: 'generating a share link',
  CreateTeam: 'creating a team',
  CreateToken: 'creating an API token',
  DeclineTeamInvite: "declining a team invite from the email's Decline link",
  DeleteChangeLog: "clearing a site's since-removed change history",
  DeleteChangeLogEntry: "removing one entry from a site's since-removed change history",
  DeleteComment: 'deleting a comment',
  DeleteCustomTheme: 'deleting a saved custom theme',
  DeleteSite: 'deleting a site',
  DeleteFolder: 'deleting a folder',
  DeleteImage: 'deleting a saved image',
  DeleteShareLink: 'deleting a share link',
  DeleteTab: 'deleting a tab',
  DeleteTeam: 'deleting a team',
  DismissShared: "removing a shared site from a visitor's shared list",
  DismissTimelineEvent: 'clearing one entry from the activity timeline',
  DismissTimelineEvents: 'clearing entries from the activity timeline',
  ExtendShareLink: "extending a share link's expiry",
  FindSites: 'searching for a site, from an AI tool connected over MCP',
  InviteTeamMember: 'inviting someone to a team',
  JoinTeamByInviteLink: 'joining a team through its invite link',
  LinkTab: 'linking a tab into another site',
  List: "listing a visitor's sites",
  ListChangeLog: "listing a site's since-removed change history",
  ListCustomThemes: "listing an account's saved custom themes",
  ListFolders: "listing an account's folders",
  ListImages: 'listing the images saved to an account',
  ListShareLinks: "listing a site's share links",
  ListShared: 'listing sites shared with a visitor',
  ListTeamInvites: "listing an account's pending team invites",
  ListTeams: "listing an account's teams",
  ListTemplates: 'listing available templates, from an AI tool connected over MCP',
  ListTokens: "listing an account's API tokens",
  LoadSelf: "loading a visitor's own profile details",
  LoadShared: 'opening a site through a share link',
  LoadTab: "loading a tab's contents",
  LoadTeam: "loading a team's details",
  LoadTeamLibrary: "loading a team's shared site library",
  NotifyAssignedAction: 'emailing someone about an action assigned to them',
  OauthExchange: 'connecting an AI tool over MCP',
  ReadSite: 'reading a site, from an AI tool connected over MCP',
  ReadTeamInviteDecline: "opening a team invite email's Decline link",
  RenameSite: 'renaming a site, from an AI tool connected over MCP',
  ResolveTeamInviteLink: "opening a team's invite link",
  RevokeTeamInviteLink: "turning off a team's invite link",
  RevokeToken: 'revoking an API token',
  SaveSiteMeta: "saving a site's name or other details",
  SaveSelf: "saving a visitor's own profile details",
  SaveTab: "saving a tab's contents",
  SearchIcons: 'searching the icon catalogue by name, from an AI tool connected over MCP',
  SendEmail: 'sending a transactional or lifecycle email',
  SetFolder: 'moving a site into, or out of, a folder',
  SetSharePassword: 'setting a password on a share link',
  ShareSite: 'generating a share link, from an AI tool connected over MCP',
  StyleSite: 'changing a site’s theme, font or finish, from an AI tool connected over MCP',
  UpdateCustomTheme: 'updating a saved custom theme',
  UpdateSite: 'updating a site, from an AI tool connected over MCP',
  UpdateFolder: 'renaming or updating a folder',
  UpdateTeam: "updating a team's name or organisation",
  UploadImage: 'uploading an image',
};
