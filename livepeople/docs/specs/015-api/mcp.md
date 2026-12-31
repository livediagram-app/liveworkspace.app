# MCP and CLI

livepeople is a package the one MCP and the one CLI run. Tools cover people, records, reminders, actions, reviews and connected
files, each through the API with the caller's own access.

- What an assistant adds is marked with its name and whose account it used, and shows that on the timeline.
- A list of people returns names. Reading someone's file is its own call.
- No tool sends the summary email, shares a person or marks a part to share. Those are for a human,
  and the API refuses an API token that tries (`403 needs_a_person`): a share link, a rule that emails the summary, and a change
  to the address it goes to. A file a token brings in has no part marked to share, and a catchup an assistant finished sends no
  summary.
