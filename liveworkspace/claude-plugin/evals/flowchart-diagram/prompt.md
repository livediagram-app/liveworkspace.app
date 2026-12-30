---
name: flowchart-diagram
tags: [livediagram]
runs: 1
max_turns: 20
timeout_seconds: 400
allowed_tools: [Skill]
---

In livediagram, draw a flowchart of our password reset: the user asks for a reset, we email a link, if the link has expired they ask again, otherwise they set a new password and are signed in.
