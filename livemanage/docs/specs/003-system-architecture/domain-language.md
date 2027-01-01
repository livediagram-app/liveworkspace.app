# Domain language

| Word            | Means                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| **Person**      | One item, and the human it is about. Index kind `person`, API noun `person`, opened at `/person/<id>` |
| **Record**      | One dated thing on a person's timeline: a catchup, a performance entry, a meeting or a comment        |
| **Catchup**     | A one-to-one: its date, sentiment, notes, themes and actions                                          |
| **Performance** | A good or a bad thing that happened. Always blue, so it never reads as a catchup                      |
| **Reminder**    | Something to bring up. It stands in the next catchup until it is ticked or moved to the one after     |
| **Action**      | Something agreed, with a person to do it and perhaps a due date                                       |
| **Review**      | A performance review over a period. Optional                                                          |
| **Rhythm**      | How often to catch up with someone                                                                    |

The signed-in user is **you**, never "the manager". The one the file is about is never "the user".
