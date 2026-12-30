---
name: liveknowledge
description: Answer from and look after a team's knowledgebase in liveknowledge, part of liveworkspace. Use when the person asks what their team's docs, wiki, handbook, policies or runbooks say, asks a question their knowledgebase should answer, or wants pages written, updated, suggested, organised, labelled, approved or assigned as a course, or a new knowledgebase made.
---

# Knowledgebases in liveknowledge

Read the `liveworkspace` skill's loop first. A knowledgebase is the `knowledgebase` kind; its editing tools come
from `list_app_tools` with kind "knowledgebase", and its `guide` there sets the rules for trust, health, gaps and
writing. Those rules are the team's: follow them exactly. This skill is the judgement around them.

## Answering a question

1. **Context first.** `get_knowledge_context` answers the pages the team wants every agent to read and what this
   connection may do. Call it once per knowledgebase per conversation, before anything else.
2. **Search, do not browse.** `search_knowledge_pages` with the question's key words; `read_knowledge_page` only
   when a passage is not enough.
3. **Weigh what you found.** Prefer verified, healthy, recent pages. When an answer rests on a stale, never-verified
   or low-health page, or two pages disagree, say so in the answer: the guide says how to judge each.
4. **Cite.** Name the pages the answer came from so the person can check them.
5. **No answer is an answer.** When the knowledgebase does not cover it, say so and record the question with
   `report_knowledge_gap` instead of filling the gap from general knowledge as if the team had written it.

## Changing pages

- **Suggest unless allowed to write.** `suggest_knowledge_edit` leaves a change for a person to accept. Write
  directly with `write_knowledge_page` only where the knowledgebase's AI Editing and this connection allow it; the
  answers say so per page. Never change AI Editing (`set_knowledge_ai_editing`) unless the person asks.
- **Small, sourced edits.** Fix the passage that is wrong, with the reason, rather than rewriting the page.
- **New pages** go under the parent they belong to (`create_knowledge_page`) and start unverified; ask a person to
  approve one with `request_knowledge_approval` when it matters.
- **Tags are labels**, never pages that stand for a tag: `label_knowledge_page` and `change_knowledge_labels`.
- **Nothing is deleted for good.** `trash_knowledge_page` moves a page and its children to the page Trash, and
  `restore_knowledge_page` brings them back; still ask first.

## Making a knowledgebase

`create_item` with kind "knowledgebase" makes it empty, and `create_knowledgebase` makes it with its first pages in one
call. Plan the page tree first (five to ten top-level pages, each a
topic people look for) and write each page as a short, scannable answer with headings. Courses (pages to read with
questions) are listed by `list_knowledge_courses`; `assign_knowledge_course` sets who one is for.
