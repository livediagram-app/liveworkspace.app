# Automations

Rules are the platform's (`@liveworkspace/automations`). livepeople adds what starts one: a catchup saved, a performance entry
added, an action created, an action overdue, a day before a catchup, and a review's period ending.

## The catchup summary email

A rule can email a summary after a catchup. It is **off until set up**, and setting it up shows a preview of the exact email.

- It holds the date, the **agreed actions** and the **parts marked to share**. Nothing else exists in the function that
  writes it: it is given those three, never the catchup.
- It never holds the sentiment, a performance entry, a theme, a reminder or an unmarked part.
- With no email for the person it isn't sent, and the rule says so.
- With no action and no marked part there is nothing to send, and nothing is.
