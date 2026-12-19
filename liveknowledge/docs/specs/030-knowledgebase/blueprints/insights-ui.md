# Insights UI blueprint

Derived from [Insights](../insights.md): the knowledgebase's third view, over `GET knowledge` and the routes
its actions call ([api.md](../../015-api/api.md) "Knowledge"). It is drawn on the surface the
[Ask UI blueprint](ask-ui.md) "The views" describes and shares its session, rights, page picker, Draft a Page
and AI Settings. The dashboard was seen in a browser on 2026-11-21; a conflict's row only through a stubbed read.

| Piece                                      | File                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| the read and the actions' runner           | `components/insights/useKnowledgeOverview.ts`                                                                       |
| the view: its states, actions and dialogs  | `components/insights/InsightsView.tsx`                                                                              |
| the dashboard's layout and its loading     | `components/insights/InsightsDashboard.tsx`, `DashboardLoading.tsx`                                                 |
| the topics, their address and summaries    | `lib/knowledge-ask/insights-topic.ts`, `useInsightsTopic.ts`, `topic-summaries.ts`                                  |
| the dashboard's tiles and a topic's page   | `components/insights/InsightsTopics.tsx`, `TopicTile.tsx`, `InsightsTopicPage.tsx`, `ReadsTrendCard.tsx`            |
| the figure tiles and their pictures        | `components/insights/FigureTiles.tsx`, `ReadsSparkline.tsx`, `TileVisuals.tsx`, `lib/knowledge-ask/tile-visuals.ts` |
| Needs Attention and its rows               | `NeedsAttention.tsx`, `ConflictRow.tsx`, `QuestionRow.tsx`, `SuggestionRow.tsx`                                     |
| a card, its cap and Show All               | `components/insights/InsightsSection.tsx`, `useShowAll.tsx`                                                         |
| the other cards                            | `AgentsSection.tsx`, `HealthAndContext.tsx`, `MostReadCard.tsx`                                                     |
| an agent's card, and the AI Editing line   | `AgentCard.tsx`, `AiEditingLine.tsx`; `components/knowledge-settings/useAiEditingLevel.ts`                          |
| Connect an Agent                           | the Connect view ([its blueprint](mcp-connect-ui.md))                                                               |
| the owner emails' requests and words       | `lib/api/knowledge-emails.ts`, `lib/knowledge-ask/email-words.ts`                                                   |
| the words and the figures                  | `lib/knowledge-ask/overview-words.ts`, `lib/knowledge-ask/dashboard-figures.ts`                                     |
| accept and dismiss a suggestion, refusals  | `lib/knowledge-ask/suggestions-api.ts`                                                                              |
| the reads by day and Most Read (api)       | `countDailyReads` + `dailyReads`, `countMostRead` in `packages/knowledge/src/sql/reads.ts`; `handleOverview`        |
| the lists of Work Tracker 1701, 1702 (api) | `apps/api/src/knowledge/insights-lists.ts`, shaped in `insights-lists-shape.ts`; names `insights-people.ts`         |
| Pages With the Best Health                 | `bestHealthPages` in `packages/knowledge/src/page-health.ts`; `components/insights/BestHealthCard.tsx`              |
| the average health's ring and gauge        | `ScoreRing` (`components/knowledge/PageHealthScore.tsx`); `components/insights/HealthGauge.tsx`                     |
| Open Comments and Waiting for Approval     | `components/insights/CommentRow.tsx`, `ApprovalRow.tsx`; `lib/knowledge/go-to-page-part.ts`                         |
| Most Liked and Most Followed               | `components/insights/PageFavourCards.tsx`                                                                           |
| whose agent it is                          | `agent_seen.person` (`agent-seen.ts`, step V52); `connected-agents.ts`; `AgentCard.tsx`                             |
| the new lists' words                       | `lib/knowledge-ask/health-words.ts`, `lib/knowledge-ask/attention-words.ts`                                         |
| Edits Over 14 Days, writers (api)          | `apps/api/src/knowledge/insights-writing.ts`                                                                        |
| Edits Over 14 Days, writers (editor)       | `components/insights/EditsTrendCard.tsx`, `WritersCards.tsx`; `lib/knowledge-ask/writing-words.ts`                  |
| Needs Attention's containers               | `components/insights/NeedsAttention.tsx`, `AttentionKinds.tsx`; `lib/knowledge-ask/attention-kinds.ts`              |

## The read

`useKnowledgeOverview(who, documentId, enabled)` holds `loading`, `ready` or `failed`. It asks `apiKnowledgeOverview`
when the view mounts and each time `refresh()` is called; the effect's `AbortSignal` ends a read the view no longer
wants. A re-read that fails keeps what is on show. `enabled` is false for a knowledgebase kept Offline: no request.
There is no timer.

The figures band and Most Read ask nothing of their own: `handleOverview` runs two more statements in its one
`Promise.all`. `countDailyReads(now)`: `SUM(reads)` by `day` and `reader_kind` over the last `READS_TREND_DAYS` (14)
days, a range of `page_reads`' primary key (day first), at most 28 rows; `dailyReads(rows, now)` fills the days with
none, oldest first. `countMostRead(now)`: the last 7 days' reads by `tab`, people and agents apart, most first then
by tab, `LIMIT 10`; the route drops a tab no longer in the document and keeps `MOST_READ_PAGES` (5). The answer gains
`reads: { days, mostRead }`.

`run(id, action, failureText)` runs one action: a second with the same `id` while the first is out does nothing; the
ids running are `busy` (a button's busy look); a refusal becomes `failure`, said in an error callout above the
sections and cleared when the next action starts; a success calls `refresh()`. So an action costs its own request
and one read.

## The topics and their address

`lib/knowledge-ask/insights-topic.ts` (pure but for `showInsightsTopic` and `backToInsightsDashboard`):

- `INSIGHTS_TOPICS`: `{ topic, label, about }` for `attention` "Needs Attention", `health` "Page Health", `reads`
  "Reading", `agents` "Connected Agents" (Work Tracker 1698; the id and its address stay `agents`), in the dashboard's
  order. `InsightsTopic` is the union of the four ids.
- `INSIGHTS_TOPIC_PARAM` (`topic`) and `ATTENTION_SHOW_PARAM` (`show`). `insightsTopicOf(search)`: the topic the query
  names, `null` for none or one it does not know. `attentionShowOf(search)`: `questions`, `conflicts`,
  `suggestions`, `comments` or `approvals`, else `all`.
- `insightsTopicQuery(topic, show)`: the query pairs a topic's address adds (`{ topic }`, with `show` for Needs
  Attention when not `all`); `{}` for the dashboard.
- `showInsightsTopic(topic, { show, replace })`: `showKnowledgeView('insights', { query, replace })`. From the
  dashboard without `replace` it pushes and notes `pushed` (module state), so `backToInsightsDashboard()` is the
  browser's Back; a topic opened by its address (a reload, a link) has no dashboard entry behind it, so going back
  replaces the entry with the dashboard's. `insightsStepsBack()`: 1 while a pushed topic shows, else 0; the
  header chevron passes it to `backFromKnowledgeView(extra)`, which goes `history.go(-(1 + extra))`, past the topic
  to the view before.
- `knowledge-view.ts`: `knowledgeViewHref(href, view, query = {})` drops `VIEW_QUERY_PARAMS` (`topic`, `show`) before
  it sets `view` and then `query`, so another view's address never carries a topic. `showKnowledgeView(view, { replace,
query })` does nothing only when the address it would make is the one shown; it adds a trail step only when the
  view itself changes.
- `useInsightsTopic()`: `{ topic, show }` from `useSyncExternalStore(subscribeKnowledgeView, () =>
location.search)`, so Back, Forward and a press re-render it.
- The footer's Insights tab, pressed while a topic shows, calls `showInsightsTopic(null)`. The rail's Review All is
  `showInsightsTopic('attention', { show: 'suggestions' })`, a Health Score's Show Conflicts the same at
  `conflicts`, and Connect's way to the agents `showInsightsTopic('agents')`. `attention-filter-ask.ts` is gone. The
  api's **Two Pages Disagree** email links `?view=insights&topic=attention&show=conflicts`.

## The dashboard

`InsightsDashboard` lays the ready view out (insights.md "The view, as built"): with no topic it draws
`InsightsTopics`, else `InsightsTopicPage` for the topic. The content is at most `max-w-7xl`, centred, `px-4
sm:px-6`. On a change of topic the scroll box (`[data-insights]`) goes to its top, and a topic's page focuses its
region (`tabIndex={-1}`, named by the topic's label).

- **`InsightsTopics`** (`components/insights/InsightsTopics.tsx`): a `grid gap-4 sm:gap-5 lg:grid-cols-2` of four
  `TopicTile`s (Needs Attention's counts a `grid grid-cols-3 gap-2 sm:grid-cols-5` of five `AttentionCount`s:
  Questions, Disagreements, Suggested Edits, Comments, Approvals; the Page Health tile one tile whatever the Review
  Period: `figure` the average (`'None'` with no pages), `badge` its word in `HEALTH_TONE[label].ink`, `line` "average
  health across N pages", then `HealthGauge` and, while verification is on, the verified line
  `verifiedLine(parts)` "66% of pages verified: 2 verified, 1 never"), from the pure `topicSummaries(overview)` (`lib/knowledge-ask/topic-summaries.ts`: the attention
  counts and its first `TOPIC_PREVIEW_ROWS` (3) `attentionItems`, the 3 lowest-health pages and the not-read total,
  the 3 most read pages and the required-reading count, the agents and writers, the context budget).
- **`TopicTile`** (`components/insights/TopicTile.tsx`): a `section` (`aria-labelledby` its heading) with the card's
  border and surface (`INSIGHTS_CARD`), `relative`, `group`, `p-4 sm:p-5`, `hover:border-slate-300
dark:hover:border-slate-600`, `hover:shadow-sm`. Its heading's `button` (`data-topic-open`, a pointer) holds the
  topic's icon well and its label, and its `after:absolute after:inset-0 after:rounded-2xl` covers the tile, so the
  whole tile is its target; its focus ring is drawn on that cover (`focus-visible:after:ring-2`). Its accessible
  name is "Open <label>", its description the summary's words (`aria-describedby`). A chevron (`RowChevronIcon`)
  at its top right moves 2px right on the group's hover (none under reduced motion). The figure (`text-3xl`
  semibold tabular) and its line, then the picture, then the preview rows (`text-[13px]`, one line each,
  truncated, a hairline above them), all under the cover. Any control of its own (Needs Attention's three counts)
  is `relative z-10` above the cover. The amber mark is the figure tiles' dot.
- **`InsightsTopicPage`** (`components/insights/InsightsTopicPage.tsx`): no breadcrumb (Work Tracker 1543); the
  topic's cards from the top: Needs Attention's `AttentionTiles` and `NeedsAttention` with
  `cap={ATTENTION_PAGE_CAP}` (10); the others two `COLUMN` stacks in `lg:grid lg:grid-cols-2 lg:items-start`, one
  column below `lg`.
- **The header on a topic's page** (`InsightsView`): `KnowledgeViewHeader` takes `title={insightsTopicLabel(topic)}`,
  `about` the topic's line from `INSIGHTS_TOPICS`, and `back={{ to: 'Insights', onBack: backToInsightsDashboard,
description: 'Returns to the dashboard, where you left it.' }}`, from the first draw (loading, failed or ready),
  so the header names the page before the read lands. `ViewBackChevron` with `back` draws the same `BackChevron` in
  the same `HoverCard` ("Back to Insights"), calling `onBack` in place of `backFromKnowledgeView`; without it, the
  view's own way back as before. The dashboard passes no `back`. The title is the header's `h1`, `truncate`, so a
  long name ends in an ellipsis before the buttons on a phone.
- **Back at the dashboard where it was left** (`InsightsDashboard`): `open()` notes the scroll box's `scrollTop`
  (`[data-insights]`) and the topic in a ref before it shows the topic; when the topic goes back to `null` (the
  chevron, or the browser's Back) the scroll box is set to that `scrollTop` and the tile's open button
  (`[data-topic-open="<topic>"]`) takes the focus (`preventScroll`). A dashboard reached any other way (a reload at
  a topic, then back) starts at the top.
- **Telemetry:** `UI·Opened·InsightsTopic` when a tile opens its topic (the topic's id is not sent).

- **The average health's pictures** (Work Tracker 1694): `ScoreRing` (exported from `PageHealthScore.tsx`, the
  page's own ring, `size-14`, the arc `currentColor` in `HEALTH_TONE[label].ink`) leads Knowledge Health; `HealthGauge`
  (`components/insights/HealthGauge.tsx`, `aria-hidden`, `data-tile-visual="health"`) is the tile's 28px strip: an
  8px track (`bg-slate-100 dark:bg-slate-800`) with a fill `width: score%` in `HEALTH_TONE[label].fill`, two 1px
  marks at `HEALTH_FAIR_MIN` (45) and `HEALTH_HEALTHY_MIN` (75), and a caption of the 0 and 100 ends; with no pages
  the bare track. The label is `healthLabel(average)` from `@liveknowledge/knowledge`, the function each page's
  score uses. Spoken: `averageHealthSpoken(average, label)` "Average health 71 of 100, Fair".
- **The figures** (`dashboardFigures(overview)`, pure, in `dashboard-figures.ts`): `readsWeek` (people, agents,
  total, from the last 7 of `reads.days`), `comments` and `approvals` (`openComments.total`, `approvals.total`, 0 from
  an older api), `agents` and `writers` (agents whose scopes hold `write` once
  `agentsUnderAiEditing` has read them through the live AI Editing level: none under Suggest Edits Only), `questions`
  and `asks` (the sum of `asked`), `conflicts`, `suggestions`, `verifiedShare` (`verified / total`, rounded down to a
  whole percent so a knowledgebase with one page unverified never says 100%) and `reviewDue`.
- **A tile** (`FigureTile`): a `button` (`min-h-[104px]`, the card's border and surface, a brand focus ring, a
  pointer), its words (`text-xs` medium) over its figure (`text-2xl` semibold, tabular) and a line under it; the Reads
  tile adds `ReadsSparkline`. The button's `aria-label` is its words and its figure ("Open Questions: 3", with ",
  needs attention" when it carries the amber dot); its line is its description (`aria-describedby`); its hover
  card (`HoverCard`, `block`) says what pressing it does. A filtering tile is `aria-pressed`.
- **Pressing a figure tile** (`AttentionTiles`, Needs Attention's page, Work Tracker 1703): `goToAttentionKind(kind)`
  replaces the address's `show` with the tile's kind (`showInsightsTopic('attention', { show, replace: true })`),
  scrolls that kind's container into view (`scrollIntoView({ block: 'start', behavior })`, `auto` under reduced
  motion) and focuses it. A tile has no `aria-pressed`: it no longer filters.
- **The sparkline** (`ReadsSparkline`): an `svg` a bar a day, each day a people bar (`fill-brand-700`,
  `dark:fill-brand-300`) under an agents bar (`fill-brand-400`, `dark:fill-brand-600`), heights scaled to the busiest
  day, a 1px hairline for a day with none, `preserveAspectRatio="none"`, 28px high, the tile's width. Inside the
  tile's button it is hidden from screen readers; its words (`readsSparkLabel(days)`) are part of the tile's
  description instead, since a button's content is not read as its own image.
- **The other tiles' pictures** (`TileVisuals.tsx`, from the pure `tile-visuals.ts`): each in the tile's `children`
  slot, `aria-hidden`, its words passed as the tile's `spoken` text. `agentShares` (the 4 agents reading most this
  week and an "others" piece, shares of agent reads) and `verifiedParts` (verified, Review Due and never verified, as
  shares of `total`). `now` is read once per render of the band. Bars are HTML flex pieces (no SVG scaling), so a
  thin share keeps a 2px minimum and rounds cleanly.
- **The three figure tiles' rows** (Work Tracker 1704, `NamedRows` in `TileVisuals.tsx`): a `FigureTile` is
  `min-h-[214px]`, its words, then the figure (`text-2xl`) with its line beside it on one baseline (`text-xs`,
  truncated), then, pushed to its foot (`mt-auto`) under a hairline (`border-t`, `pt-2.5`, `mt-3`), three rows of a
  `grid grid-cols-[minmax(0,1fr)_56px_52px] gap-2.5 h-[26px]`: a name (`text-[12.5px]`, slate-700/200, truncated), a
  6px bar on the track (`bg-slate-100 dark:bg-slate-800`, pieces `minWidth: 2` while above 0) and a figure
  (`text-xs`, tabular, right). Under them the foot (`text-[11px]`, slate-500/400). From the pure `tile-visuals.ts`:
  `questionRows(questions)` (the 3 most asked, a tie the latest, `people` = `min(byPeople, asked)`, `agents` the
  rest, `most` the first's asks, `more` the rest), `conflictRows(conflicts, now)` (the 3 oldest by `foundAt`, each
  `days` open, `old` from `OLD_WAIT_DAYS` 7, the bar `min(days, CONFLICT_BAR_DAYS 14) / 14`, `more`) and
  `waitBuckets(suggestions, now)` (`today` 0 days, `week` 1 to 6, `older` 7 or more). Tones: people
  `PEOPLE_BG`, agents `AGENT_BG`; a conflict under a week `bg-slate-300 dark:bg-slate-600`, from a week
  `bg-amber-500`, its figure `font-semibold text-amber-800 dark:text-amber-300`; the buckets `bg-slate-200
dark:bg-slate-700`, `bg-slate-500 dark:bg-slate-400`, `bg-amber-500`, the last bucket's figure amber while above 0.
  Spoken (`questionsSpoken`, `conflictsSpoken`, `suggestionsSpoken`) as insights.md "The figure tiles" says. With
  none, `TileEmpty`: a tick in the brand's ink and the empty words, at the foot under the hairline. The lines:
  `questionsLine` as before, `conflictsLine` "Oldest open 9 days" / "Found 2 days ago" / "Oldest found today",
  `suggestionsLine` "Oldest waits 9 days" / "Waiting 3 days" / "Waiting since today".
- **The phone's jump strip** (`AttentionJumpStrip` in `FigureTiles.tsx`): below `sm` the tiles' grid is `hidden` and a
  `nav` "Go to" of five buttons in urgency order (`grid-cols-3`, `COUNT_BUTTON`'s look) takes its place, each its
  figure (`text-lg`), its word ("Disagree", "Approvals", "Edits", "Comments", "Questions") and, on Disagree and
  Approvals while above 0, the amber dot; named "Pages That Disagree: 3", and calling `goToAttentionKind`. From `sm`
  the strip is `hidden` and the tiles show.
- **Needs Attention's containers** (`NeedsAttention`, Work Tracker 1703): a `div` (`data-attention-kinds`, `flex
flex-col gap-4 sm:gap-5`) of five, in `ATTENTION_KINDS`' order (`lib/knowledge-ask/attention-kinds.ts`: `conflicts`,
  `approvals`, `suggestions`, `comments`, `questions`, each `{ kind, title, about, emptyLine }`). Each is
  `AttentionKindCard` (`AttentionKinds.tsx`): an `InsightsSection` (`id` `ai-attention-<kind>`, its glyph, `title`,
  `about`, `count` the kind's total: `conflicts.length`, `approvals.total`, `suggestions.length`,
  `openComments.total`, `questions.length`) over a `ul` of `attentionItems(overview, kind)` divided by hairlines (no
  eyebrow: the card says the kind), capped by `useShowAll(rows, ATTENTION_KIND_CAP)` (3). With no rows,
  `AttentionKindFolded`: a `section` of the same card (`aria-labelledby`, `data-ai-section`, `tabIndex -1`, `px-4
py-3.5 sm:px-5`) holding the glyph well, the heading with a tick and "None" in the brand's ink, and the empty line.
  The key note and the cost line are the first thing in Pages That Disagree (folded or not). No `SegmentedToggle`.
- **Going to a container** (`goToAttentionKind(kind, onShow)` in `NeedsAttention.tsx`): `onShow(kind)` (a replace),
  then on the next frame the container `[data-ai-section="ai-attention-<kind>"]` is scrolled to its top and focused
  (`preventScroll`). `NeedsAttention` runs it from an effect whenever `show` is a kind, so an address at a kind (a
  link, a reload, the dashboard's five counts, Review All) lands there; `InsightsDashboard`'s topic effect leaves the
  scroll and focus to it when the topic is Needs Attention with a kind.
- **Caps** (`useShowAll(rows, cap)`): the rows past `cap` are not drawn until **Show All N** (a `ghost` `xs`
  button, `aria-expanded`) is pressed; **Show Fewer** folds them. Caps: each Needs Attention container 3
  (`ATTENTION_KIND_CAP`), Connected Agents 4, Always in Context 5, Pages With One Writer 6 (`ONE_WRITER_SHOWN`).
- **Reads Over 14 Days** (`ReadsTrendCard`): an `InsightsSection` heading Reading's page, the week's reads
  (`text-3xl`) with the two dots' counts, and `ReadsSparkline` with `tall`.
- **Most Read** (`MostReadCard`): an `ol`, a row a page: its title (a button that opens the page, truncated), its
  figures ("12 people, 4 agents" in words for a screen reader, `12 · 4` with two swatches on screen) and a 6px bar
  whose length is the page's reads against the most read, split people and agents in the sparkline's tones.

| Card               | Rows from            | Empty state                                        | Writer's actions                                                                             |
| ------------------ | -------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Needs Attention    | a container a kind   | each folds to one line, "None" and its `emptyLine` | Is Right; Ask Both Owners; Not a Conflict; Accept; Dismiss; Draft a Page; dismiss a question |
| Edits Over 14 Days | `edits`              | "No Edits Yet." with the hairline bars             | none                                                                                         |
| Top Contributors   | `writers`            | "No Writers Yet"                                   | none                                                                                         |
| One Writer         | `oneWriter`          | "Every Page Has Two Writers or More"               | none (a row opens its page)                                                                  |
| Connected Agents   | `agents`             | "No Agents Yet", Connect an Agent                  | Change (AI Editing, an Editor's)                                                             |
| Knowledge Health   | `health`             | "No Pages Yet"                                     | Remind the Owners                                                                            |
| Always in Context  | `context`            | "No Pages in Context Yet"                          | Add a Page; remove                                                                           |
| Most Read          | `reads.mostRead`     | "No Reads Yet"                                     | none (a row opens its page)                                                                  |
| Most Liked         | `mostLiked`          | "No Reactions Yet"                                 | none (a row opens its page)                                                                  |
| Most Followed      | `mostFollowed`       | "No Followers Yet"                                 | none (a row opens its page)                                                                  |
| Best Health        | `bestHealth`         | "No Pages Yet"; "No Healthy Pages Yet"             | none (a row opens its page)                                                                  |
| What an Agent Sees | the read, or nothing | a made-up page                                     | none                                                                                         |

The key: built-in AI checks for conflicts with no key (`overview.hasAi`), so the dashboard says nothing of a key.
Only on a server with no built-in AI and no key (`hasAi` false) does the Disagreements filter carry a small
`role="note"` line, "This server has no built-in AI, so finding pages that disagree needs your team's AI key." with
**Open AI Settings** (a link-styled button) for `manageAi`, and "Ask an Editor to add one." for anyone else. Draft a
Page from a gap is offered whenever `hasAi`.

## The rows

Each card is `InsightsSection`: a `section` named by its heading's words (the count sits beside them in a `CountBadge`,
outside the name), one line about it, an optional action at the right, then its rows or a `CompactEmptyState`.

- **Agents.** `agentDoor(agent)`: the row's `door` when the room noted its token; else, from the name, "MCP", "CLI"
  and "API Token" (what the api counts a client under when it sends none), any other name being the client's own.
  `agentAbilityChips(agent, level)`: `Reads`; `Suggests Edits` with `suggest`; with `write`, `Edits Unverified
Pages` under `unverified` and `Edits Any Page` under `any` (none under `suggest`); a row without scopes shows
  `Reads`. The level is `knowledgeSettingsStore.aiEditingOf(documentId).level`, read live (`useAiEditingLevel`), so
  the chips follow a change of AI Editing at once. `lastSeenText`: "Last seen today", "yesterday", "N days ago". A
  top page is a button that shows Pages at that page (`openPassage`). A card has no menu (Work Tracker 1542).
- **The AI Editing line** (`AiEditingLine.tsx`), under Connected Agents' cards (and its empty state), a hairline
  above it: a shield icon, "AI Editing: **<level>**. It sets what every connected agent may change, within its
  person's role." (`aiEditingLineText`, `ai-editing-words.ts`); for `askRights.manageAgents` a link-styled
  **Change** button after it (pointer, focus ring, 44 px tall on a phone) that calls `openAiEditing()`.
- **Connect an Agent** is `showKnowledgeView('connect')`: the [Connect view](mcp-connect-ui.md), which replaced
  the dialog.
- **Conflicts.** Each side shows its title (a button to its page), `trustText` and the passage
  (`whitespace-pre-wrap`, six lines at most). `<A> Is Right` opens B; `<B> Is Right`
  opens A, each at the passage that disagrees: a side carries `firstBlock` (the passage's `first_block`, from the
  overview route), and `openPassage(chrome, tab, block)` brings that block into view and lights it, the search
  dialog's own way in (`goToBlock`). A side's title opens its page at its passage the same way. Not a Conflict is `apiDismissKnowledgeConflict`.
- **The owner emails.** `canEmailOwners` is `askRights.emailOwners` (an Editor or a Participant of the whole
  knowledgebase with an account) and `reviewEmails.available`. **Ask Both Owners** (a mail icon, `secondary`) sits before Not a Conflict
  while the conflict has no `askedAt`; with one, `ownersEmailedText('ask', …)` ("Owners asked 14 Nov") is there
  instead. **Remind the Owners** (a bell icon) is the Health section's action while `reviewDue + neverVerified`
  is over zero; while `remindedThisWeek(remindedAt, now)` it is "Owners reminded 14 Nov". Each press is `run` under
  `ask:<id>` or `remind-owners` (the button's busy look, one at a time), then `toast.info(emailResultText(result,
kind, now))` and the overview read again; a thrown request is `emailFailureText` in the error callout.
- **Questions.** `askedByText`: "Asked once" or "Asked N times", then "by people" and "the <agent>" for each agent
  that asked, joined with commas and "and". Draft a Page is `useDraftPage(session, hasAi, aiOn)` (ask-ui.md "Pages made
  here"); the row stays until dismissed (`apiDismissKnowledgeQuestion`).
- **Suggestions.** `suggestionLines`: `before` as removed lines (none for an `append`) and `after` as added lines,
  empty lines left out. A removed line is a `del` with "−", a strike and a rose tint; an added line an `ins` with
  "+" and an emerald tint; each also carries a visually hidden "Removed:" or "Added:". Accept is
  `POST suggestions/<id>/accept`, Dismiss `POST suggestions/<id>/dismiss` (`suggestions-api.ts`, written beside the
  wire types because `lib/api/knowledge.ts` has no function for either; they belong there). `suggestion_stale`
  (409) says the page has changed since.
- **Health.** `healthParts`: three parts in order. The bar is a flex row with a 1px gap; a part with pages grows by
  its count and is 4px wide at least; a part with none is not drawn. Fills: `brand-700`, `amber-400`, `slate-300`
  (dark theme: `brand-300`, `amber-500`, `slate-600`). The bar is `role="img"` with "Of 64 pages: 59 verified, 3
  review due, 2 never verified."; the legend repeats the three as swatch, name and count.
- **Always in Context.** The budget is a `progressbar` (`aria-valuetext` "4,410 of 8,000 tokens"), amber when over.
  Add a Page opens `PagePickerDialog`; a page already in is listed dimmed with "Already In". Add and remove are
  `apiSetPageKnowledge(..., { context })`. Over the budget the route answers 409 `context_budget` and the callout
  says `contextBudgetText`: "This page is 4,000 tokens and 4,410 of 8,000 are in use. Take another page out of
  Always in Context first." The page tree's own Always in Context mark follows the room's `tab-meta` patch.
- **What an Agent Sees.** `agentSample(overview, now)`: a `search_knowledge("<title>")` line, then the page, its
  trust and a passage. From the first conflict's first side when there is one (a real passage, cut at 220
  characters); else a real title with a made-up passage; else all made up. Drawn in a `pre`, dark in both themes.
- **An open comment** (`CommentRow`, Work Tracker 1701): the page, the first line in a `blockquote` (none when the
  first comment is a picture alone), the writer (`threadWriter`: an AI comment "Claude for Thomas" with `AiChip`),
  "Opened 3 days ago" and the replies. **Open the Comment** calls `actions.openComment(thread)`: `InsightsView`
  opens the page (`openPassage`, as a suggestion's page) and `whenPagePart` (`lib/knowledge/go-to-page-part.ts`)
  waits, a tick at a time up to 4 s, until the page is the active tab and `[data-page-thread-id="<id>"]` (set on
  `PageThreadCard`'s `article`, `tabIndex -1`) is drawn, then scrolls it to the middle and focuses it. Given up
  quietly: the page is open.
- **A waiting approval** (`ApprovalRow`): the page, who asked (`approvalAsker`: an agent's request "Claude for
  Thomas" with `AiWriterMark` "Asked by AI"; "Someone" with no name), "Waiting 3 days" (amber from 7 days).
  **Open the Approval** opens the page the same way and presses its `[data-approval-pill]`, the meta row's pill,
  which opens the approval's popover. Neither row approves or resolves anything.

## Work Tracker 1697, 1701, 1702, 1705: the read

All in `handleOverview`'s one `Promise.all`, no request more (insights.md "The cards"):

- **The person an agent acts for.** Schema step V52 (`agentSeenPersonSchemaStep`): `ALTER TABLE agent_seen ADD COLUMN
person TEXT NULL`, asked through `PRAGMA table_info` first, no backfill. `noteAgentSeen` writes `person`
  (`accountOf(ctx)`, the account the token acts for) and rewrites inside the hour when it differs (`IS NOT`), so a row
  from before gains it on its token's next call. `seenAgents` answers `person: string | null`, never sent.
- **Names** (`insights-people.ts`, `insightsPeople(env, ids)`): the agents' persons, the waiting approvals'
  requesters and the best pages' owners, deduplicated, in one `getParticipants` call (remembered a minute an isolate),
  each to `{ name, color? }`; an id with no profile is left out, so its row says no name (an agent its name alone,
  an approval "Someone", a page "No owner").
- **Open comments** (`openThreadsRead`): `SELECT th.tab, th.id, th.created_at, substr(json_extract(th.comments,
'$[0].text'), 1, 400), json_extract(..., '$[0].authorName'), '$[0].ai', '$[0].agent', json_array_length(th.comments)
FROM page_threads th JOIN document_tabs dt ON dt.tab_id = th.tab AND dt.document_id = ? WHERE th.resolved = 0
ORDER BY th.created_at, th.id LIMIT 50`, and `COUNT(*)` beside it in the same statement (a window `COUNT(*) OVER
()`); the first line is cut to `COMMENT_LINE_CHARS` (160) on the client of the route. Wire
  `openComments: { threads: KnowledgeOpenThread[]; total }`.
- **Waiting approvals** (`waitingApprovalsRead`): `page_approvals` where `state = 'pending'` on
  `page_approvals_waiting`, joined to the knowledgebase's tabs, oldest first, `LIMIT 50` with its total. Wire
  `approvals: { pages: KnowledgeWaitingApproval[]; total }`, each `{ tab, title, requestedAt, by?: name, agent? }`.
- **Most Liked** (`mostLikedRead(now)`): reactions with `at` in the last `MOST_LIKED_DAYS` (30) grouped by `tab, emoji`,
  then by `tab` (`SUM`, `MAX(at)`), most first, `LIMIT 10`, each with its top emoji (most, then latest, then the
  emoji) by a window `ROW_NUMBER()`. The route drops a tab no longer in the document and keeps `INSIGHTS_LIST_PAGES`
  (5). Wire `mostLiked: { tab, title, reactions, emoji, emojiCount }[]`.
- **Most Followed** (`mostFollowedRead`): `page_watchers` grouped by `tab` (both scopes), most first, then `MAX(at)`
  latest, `LIMIT 10`; the route as above. Wire `mostFollowed: { tab, title, followers }[]`.
- **Best health** (`bestHealthPages(scored, low, limit = BEST_HEALTH_PAGES (20))`, pure): every scored page not in
  the low list, by score highest first, then `max(verifiedAt, updatedAt)` latest first, then tree order. Wire
  `bestHealth: { tab, title, score, label, owner?: name }[]`.
- **Measured** in `apps/api/src/routes/knowledge-insights-lists.test.ts` at 500 pages with a thread, an approval, reactions and followers on each:
  each statement is one `prepare`, under `cpuBudgetMs(150)`.

## Work Tracker 1699, 1700: writing

Derived from insights.md "Edits Over 14 Days" and "Top Contributors and Pages With One Writer". All in
`handleOverview`'s one `Promise.all` (`apps/api/src/knowledge/insights-writing.ts`), no request more:

- **Edits by day** (`dailyEditsRead(env, now)`): `SELECT strftime('%Y-%m-%d', at / 1000, 'unixepoch') AS day, CASE
  WHEN agent = '' THEN 'person' ELSE 'agent' END AS readerKind, SUM(count) AS reads, (SELECT COUNT(*) FROM
  page_activity) AS kept, (SELECT MIN(at) FROM page_activity) AS oldest FROM page_activity WHERE kind = 'saved' AND at
  > = ? GROUP BY 1, 2`on`page_activity_at`, `?` the start of the UTC day 13 days back (at most 28 rows). On the
knowledge database (`knowledgeDb`), unjoined, so a page in the Trash is still counted. `editsTrend(rows, now)`:
`dailyReads(rows, now)`(the reads' own filler, the same`{ day, people, agents }`), and `keptSince`(the UTC day of`oldest`) when `kept >= ACTIVITY_ROWS_MAX`and`oldest`is after the window's start. Wire`edits: { days:
  > KnowledgeReadsDay[]; keptSince?: string }`.
- **Writers** (`topWritersRead(env, documentId, now)`): `page_editors` joined to `document_tabs` of the
  knowledgebase, rows with `last_at` inside `WRITERS_DAYS` (90), grouped by `kind = 'ai'`, `COALESCE(agent, '')` and
  `by`: `COUNT(*)` pages and `MAX(last_at)`, most pages first, then the latest, then `by`, `LIMIT TOP_WRITERS` (5).
  Wire `writers: { agent?: string; person?: KnowledgePersonShown; pages; lastAt }[]`.
- **One writer** (`oneWriterRead(env, documentId)`): the same join grouped by `tab`, `HAVING SUM(kind <> 'ai') = 1`,
  the person's `by` (`MAX(CASE WHEN kind <> 'ai' THEN by END)`) and `MAX(last_at)`, the oldest first, then `tab`, `LIMIT
ONE_WRITER_PAGES` (10), with `COUNT(*) OVER ()` as the total. Wire `oneWriter: { pages: { tab, title, writer?:
KnowledgePersonShown, lastAt }[]; total }`; a tab not in the document's tabs is left out.
- **Names**: the writers' and one-writer pages' `by` join the one `insightsPeople` call; an id with no profile is
  left out, so a person row reads "Former Member" and an agent its name alone.
- **The editor.** `EditsTrendCard` (an `InsightsSection` "Edits Over 14 Days", `PencilIcon`, `data-ai-section`
  `ai-edits`): `editsFigures(edits)` (`writing-words.ts`: the days drawn, from `keptSince` when set, `people`,
  `agents`, `total`, `share` a whole percent); the figure (`text-3xl`) and `editsCountWords` ("edits in 14 days",
  "edit in 14 days", "edits since 4 Dec"), `ReadsSplit`, `ReadsSparkline` `tall` with `label={editsSparkLabel(days)}`,
  the axis ("14 days ago" or `keptSince` as "4 Dec", and "Today"), then the chip (`INSIGHTS_CHIP`) "38% by agents" and
  `editsSentence(figures)`, or "No Edits Yet." with its line. `EditsLine` on the Reading tile: a `rounded-xl` well
  (`bg-slate-50 dark:bg-slate-800/60`, a border) with the pencil, "**126** edits in 14 days", a 16px `ReadsSparkline`
  (84px wide, `hidden` below 360px) and "38% agents".
- `TopContributorsCard` (`WritersCards.tsx`, `UsersIcon`, `ai-writers`): an `ol` of rows: `WriterAvatar` (a `Disc` of
  the person, `size-7`, with `AiWriterMark`'s sparkle at its corner for an agent; an agent with no person the cpu
  glyph in a slate disc), `writerName(writer)` strong (an agent's name strong and " for Priya" quiet), "24 pages"
  (`pagesText`), the bar (`h-1.5`, `PEOPLE_BG` or `AGENT_BG`, `width` pages / most) and `lastEditText(lastAt, now)`
  ("Last edit 2 hours ago", "today", "yesterday", "3 days ago", "last week", "3 weeks ago"); then the key of the two
  tones. `OneWriterCard` (`UserIcon`, `ai-one-writer`): a button a page (its title, the writer's `Disc` `size-4` and
  name under it, `editedAgoText` "Edited 8 months ago", a chevron), 6 then Show All, and the foot note.
- **Measured** in `apps/api/src/routes/knowledge-insights-writing.test.ts` at 500 pages with a person and an agent
  row each and 2,000 activity rows: each statement one `prepare`, under `cpuBudgetMs(150)`.

## States

Loading: the dashboard's shape in placeholders (four topic tiles) in a `status` named "Loading Insights", on the
dashboard and on a topic's page alike, but Needs Attention's page, which draws its own: three 214px tile placeholders
(the phone strip's on a phone) over two container placeholders (a topic's page already has its header and its way back). Failed: an error callout, **Try
Again**. Offline: one `EmptyState` for the view. Ready: the dashboard or the topic's page.

## Share roles

| Action                                                             | Editor | Participant | Viewer |
| ------------------------------------------------------------------ | ------ | ----------- | ------ |
| See every section, open a page, Connect an Agent, open AI Settings | yes    | yes         | yes    |
| Is Right; Not a Conflict                                           | yes    | yes         | no     |
| Draft a Page; dismiss a question                                   | yes    | yes         | no     |
| Accept or dismiss a suggestion                                     | yes    | no          | no     |
| Add a page to Always in Context, or take one out                   | yes    | yes         | no     |
| Change (opens AI Editing) under Connected Agents                   | yes    | no          | no     |
| Ask Both Owners; Remind the Owners (signed in)                     | yes    | yes         | no     |

Every new list (Open Comments, Waiting for Approval, Most Liked, Most Followed, Pages With the Best Health, an agent's
person) is every role's to see, a Viewer's included, with nothing to press but a row that opens a page: tested "as
view" in `InsightsView.test.tsx`.

Gated on `askRights` (`resolve`, `makePages`, `context`, `manageAi`, `manageAgents`, `emailOwners`): without the flag the control is not drawn, and
each handler checks it again. Tests, a role at a time: `components/insights/InsightsView.test.tsx` "as edit",
"as participate", "as view".

## Telemetry

`UI·Opened·ConnectAgent`, `UI·Opened·InsightsTopic`, `UI·Opened·AiEditing` (the dialog's own); `UI·Used·OwnersAsked`, `OwnersReminded`, `ConflictDismissed`, `QuestionDismissed`, `SuggestionAccepted`,
`SuggestionDismissed`; `UI·Added·ContextPage`, `UI·Removed·ContextPage`. No words, names or ids.

## Tests

`lib/knowledge-ask/overview-words.test.ts`, `lib/knowledge-ask/dashboard-figures.test.ts` and
`components/insights/InsightsView.test.tsx`: one read on open and one after an action, every empty state, a
failed read, Offline, each card's rows, the passages and lines as text, the health bar's label and parts, the
over-budget refusal, each action's request, and the controls per role, each on its topic's page.
`components/insights/InsightsDashboard.test.tsx`: the four topic tiles' figures, previews and marks, a tile opening
its page (address, history entry, focus), Needs Attention's counts opening it filtered, no breadcrumb on a topic's page, Back to the dashboard at its
scroll with the tile focused, a
reload at a topic and at a filter, an unknown topic, the figure tiles pressing and unpressing, the sparkline's
label, the caps and Show All, Most Read's rows and empty state. `lib/knowledge-ask/insights-topic.test.ts` and
`topic-summaries.test.ts`: the address both ways, the steps back, the summaries. The api's `knowledge-ask-routes.test.ts`
"Insights" and `knowledge-overview-reads.test.ts`: the days filled with zeros, people and agents apart, the
14-day window, Most Read's order, its cap and a deleted page left out.
Work Tracker 1699, 1700, 1703, 1704: `writing-words.test.ts`, `tile-visuals-attention.test.ts` (the rows, buckets and
words), `attention-kinds.test.ts`, `NeedsAttention.test.tsx` (the containers, folded kinds, Show All, going to a kind),
`FigureTiles.test.tsx` (every state of the three tiles, the strip, the page's loading shape), `WritersCards.test.tsx`
(Edits Over 14 Days and its tile line, Top Contributors, Pages With One Writer);
the api's `knowledge-insights-writing.test.ts` (sums not rows, agents apart, the kept note, the 90 days, agents not a
second writer, deleted pages, no account id, the 500-page measure); e2e `insights.spec.ts` and `ask.spec.ts` reach a
kind's container.
Work Tracker 1694, 1697, 1698, 1701, 1702, 1705: `health-words.test.ts`, `attention-words.test.ts`,
`tile-visuals-agents.test.ts`, `lib/knowledge/go-to-page-part.test.ts`, `NeedsAttention.test.tsx` (the new filters,
empty states and openings), `PageHealthScore.test.tsx` (the average's ring and word), the dashboard's and the view's
(every role) tests; the api's `knowledge-insights-lists.test.ts` (each list, per role, no account id, the 500-page
measure), `agent-seen.test.ts` (the V52 step, the note) and `knowledge-agent-routes.test.ts` (the person resolved).

## AI Context on a page

Derived from [Insights](../insights.md) "AI Context on a page": a section of the page's right rail, drawn
after Page Health in `PageRailBody` (docked and in the Page Info card alike), over Page Health's own read.

| Piece                           | File                                                                              |
| ------------------------------- | --------------------------------------------------------------------------------- |
| the statements and their bounds | `packages/knowledge/src/sql/page-answers.ts`; `countPageAgentReads` in `reads.ts` |
| the table (schema step V19)     | `apps/api/src/knowledge/page-answers.ts` (`pageAnswersSchemaStep`)                |
| recording                       | `apps/api/src/routes/knowledge-ask-route.ts`                                      |
| the read                        | `handlePageHealth`, `apps/api/src/routes/knowledge-page-routes.ts`                |
| the section                     | `apps/editor/components/knowledge/PageAiContext.tsx`                              |
| Ask's waiting question          | `apps/editor/lib/knowledge-ask/ask-draft.ts`                                      |

- **The table.** `page_answers (tab TEXT, key TEXT, day TEXT, question TEXT, asked INTEGER, PRIMARY KEY (tab, key,
day))`, `day` the UTC day (`dayOf`), and a trigger that deletes a page's rows with its tab
  (`page_answers_tab_removed`), and `page_reads_tab` on `page_reads (tab, day)`, so a page's reads are a range of
  its own rows. Schema step V19, additive, `IF NOT EXISTS`.
- **Recording** (`recordPageAnswers(key, question, tabs, now)`): one `INSERT ... SELECT value FROM json_each(?)`
  upsert, a row for each distinct cited tab (12 at most, the passages Ask sends), `asked + 1` on a row already there
  and the newest words kept. The Ask route adds it to the batch that logs the answer's gaps, only when the request
  carried no earlier turns, the answer cited at least one passage and `questionKey(question)` is not empty. The
  words are trimmed, runs of space made one, cut to `PAGE_ANSWER_QUESTION_CHARS` (280).
- **Pruning** (`prunePageAnswers(now)`, in `pruneKnowledge`, the daily upkeep): rows whose day is
  `PAGE_ANSWERS_KEPT_DAYS` (30) or more back, then all but the newest `MAX_PAGE_ANSWER_ROWS` (5,000) by day.
- **The read.** `listPageAnswers(tab, now)`: the page's rows of the last 30 days grouped by key, `SUM(asked)` most
  first, then the latest day, then the key, `PAGE_ANSWERS_LISTED` (3); the words are those of the group's latest
  day. `countPageAgentReads(tab, now)`: the page's agent reads of the last 7 days by agent, most first, then by
  name, `PAGE_AGENTS_LISTED` (3). Both run beside the reads and the authors in `handlePageHealth`'s one
  `Promise.all`; each is a range of an index. The answer gains `answered: { question, asked }[]` and
  `agents: { agent, reads }[]` (`PageHealthResponse`, optional so a read held from before them is still one).
- **The section** (`PageAiContext`): a `section` named "AI Context", its `RAIL_LABEL` heading, then up to three blocks
  each under a smaller label, no card and no border:
  - **Always in Context**: a glyph, "Always in Context" and "About 1,200 tokens" (`tokens` from the read; nothing
    before it), and for an Editor (`rights.editFields`) a `Switch` (`sm`) labelled "Always in Context" calling
    `setFields(pageId, { context }, 'context')`, which shows the change at once and puts it back with the route's
    budget words in a toast on a refusal. Anyone else reads "Handed to Every Agent First" or "Not Handed to Agents
    First". Telemetry `UI·Added·ContextPage` / `UI·Removed·ContextPage`, as Insights sends.
  - **Answered From This Page**: up to three quotes (an opening curly quote in the brand's colour, then the
    question, clamped to three lines with the whole words still in the page for a screen reader) with "Asked once" or "Asked 6 times" under each; before the read, quiet
    placeholder lines; with none, the block is not drawn.
  - **Read by Agents**: each agent's name and its reads ("12 reads"); with none, the block is not drawn.
- **Offline**: `PageRailBody` does not draw the section.
- **Share roles**: every role sees it; only `rights.editFields` draws the switch (an Editor or a Participant on the
  whole knowledgebase, not Offline).
- **Performance**: no request of its own; one statement per answer; the rail renders it from the store slice Page
  Health already reads.
- **Tests.** `packages/knowledge/src/sql/page-answers.test.ts` (recording, grouping, the 30-day window, the cap,
  the agents' order); `apps/api/src/routes/knowledge-ai-context.test.ts` (recorded by an answer and not by a
  follow-up or an uncited one, every reading role, pruning, a deleted page); `PageAiContext.test.tsx` (per role,
  hidden empty blocks, the switch); `e2e/signed-in/ai-context.spec.ts` (an asked question shows under
  Answered From This Page).

## Page Insights

Derived from [Insights](../insights.md#page-insights): `components/knowledge/PageInsights.tsx`, drawn in
`PageRailBody` before AI Context (docked, card and sheet), over Page Health's read (`health.insights`,
`health.answered`, `health.created`).

- **The wire.** `PageHealthResponse.insights?: { days: KnowledgeReadsDay[]; cited?: number }`: 30 days oldest first;
  `cited` absent through a link confined to one page (no Ask there). `reads` (the week) is now summed from the same
  rows.
- **Layout** (264 px of content): the `RAIL_LABEL` heading "Page Insights"; a line of the 30-day total (`text-2xl`
  semibold tabular) and "reads in 30 days"; the bars (`ReadsSparkline` with `tall`, 40 px, its spoken label
  `readsSparkLabel(days)`); a key of two dots (People, Agents) with their counts; then a two-cell `dl` of quiet
  figures, **Cited by Ask** ("12 times", "Once", "Not yet") and **Read by Agents** ("34 times"); then **Answered
  From This Page** (moved from `PageAiContext`, the same quotes).
- **States.** Before the read: placeholder bars of the final height. A page whose `created.at` is within
  `NEW_PAGE_INSIGHT_DAYS`: a soft panel, "New This Week" and "Reads show here as people and agents open it." (no
  reads) or `readsSoFarText` ("3 reads so far: 2 by people, 1 by an agent"); no bars, and the figures only once
  Cited by Ask or Read by Agents is above zero. Otherwise no reads: the hairline bars and "No reads in 30 days".
  Offline: not drawn.
- **Directions considered.** A heat strip of 30 cells (a calendar) lost the people and agents split; two line charts
  over 30 points at 264 px were noisy and dropped small values; the stacked bars match the dashboard's sparkline and
  key, so the two tones mean the same everywhere.
- **Share roles:** every role, no control.
- **Tests:** `PageInsights.test.tsx` (the figures, the new page, no reads, a scoped link without Cited by Ask, the
  placeholder, the spoken label); `page-insights.test.ts` (`pageInsights`, `isNewPage`); the route test for `insights`
  (`knowledge-verification-off.test.ts`). An api from before Page Insights answers no `insights`: not drawn.

## Not Read in 90 Days

`components/insights/NotReadCard.tsx`, on Page Health's page beside Knowledge Health (its right column), from
`overview.notRead: { pages: { tab, title, touchedAt? }[]; total }` (absent from an older api: not drawn).

- An `InsightsSection` "Not Read in 90 Days", `count` the total, about "Pages nobody opened and no agent read in 90 days:
  worth updating, merging or deleting."; rows as Most Read's (a button a page, its title underlined on hover, a
  quiet line "Last edited 5 months ago" or "Last edit not kept", a chevron), then "4 more not listed" when the total
  passes 10. Empty: `CompactEmptyState` "Every Page Was Read".
- **Directions considered.** A switch inside Most Read (Most Read, Not Read) hid one list behind the other; a figure
  tile had no room in the band of six. Its own card keeps both lists in view.
- **Tests:** `InsightsDashboard.test.tsx` (rows, order kept, the count, the more line, the empty state, opening a page);
  `page-insights.test.ts` (`notReadPages`); the overview route test (`knowledge-verification-off.test.ts`: a new page
  left out, a page listed until read); `page-health-read.test.ts` (500 pages and 45,000 reads in one statement).

## Not built, or not known

Listed in the spec's "Not built". Also: the suggestion routes have been called only through a fake.
