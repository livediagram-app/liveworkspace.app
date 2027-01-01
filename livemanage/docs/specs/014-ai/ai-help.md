# AI Help

Where the space a person is in has AI (the built-in AI, or the space's own key), it can write a first draft for someone to
check. Asked for by Thomas, 2027-01-01, replacing "a person is never sent to a model".

| Where                | Button               | What is sent                                                                   | What comes back                                                                     |
| -------------------- | -------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| The next catchup     | Prepare With AI      | Their latest 20 records and open reminders, 12,000 characters at most together | Up to six things to bring up. Each can be kept as a reminder                        |
| A catchup's notes    | Tidy Notes With AI   | That catchup's notes                                                           | Headed topics, one line, themes and actions. Use This replaces the notes, with Undo |
| A meeting            | Find Actions With AI | That meeting's notes                                                           | The actions in them, added to the meeting                                           |
| A review in progress | Draft With AI        | Every record from its period, newest first, 12,000 characters at most          | The written parts still empty. It never replaces a word                             |

- **Where it doesn't all fit** the oldest records are left out. Reminders take at most 3,000 of the 12,000 characters. Typed
  notes over 12,000 are refused, never cut.
- **Only on a press.** Each of these first says what will be sent and which AI answers; Ask AI sends it. Nothing is ever sent
  by opening a page, by a rule or on a timer.
- **Nothing is kept until it is taken.** The server answers with a draft and writes nothing. Taking it is that person's own edit.
- **Who**: the owner and Editors, signed in, for a person who isn't Offline. For one who is, or signed out, the button asks for Sync first. Hidden where AI is off. An access token is
  refused: an assistant has a model of its own.
- **Never a rating**, a pay decision, a guess at health or private life, or anything the records don't say. The prompt says so.
- **Their name, email and photo are not added** to what is sent. Notes that say a name still say it.
- **Topics it writes are not shared** in the summary until someone turns that on.
- Which AI answers, the daily count and credits are [Ask's rules](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md).
  A draft costs one credit (`AI_CREDIT_COSTS.personDraft`), spent once it is in hand.
- The records, the notes and the draft are never logged. Telemetry counts Prepare, Notes, Review, Field and Journey and nothing else.

## Planning a journey

**Plan With AI**, a tab in Start a Journey, writes a [journey](../006-person/journeys.md)'s phases and steps from what is typed. Only
what was typed and their job role are sent, and the button says so. None of their records are, nor their name unless it was typed. The
plan is shown to check first. Nothing is kept until Start Journey, and no step becomes an action by itself.

## In a field

Every long text field has the AI mark at its top right, **Generate With AI** (Thomas, 2027-01-01, after Manager Toolkit's). One press
writes the field: it spins, then the text is there, with Undo putting back what was. Its tooltip says what it sends.

| Field                         | Told it is for                             | Also sent                                         |
| ----------------------------- | ------------------------------------------ | ------------------------------------------------- |
| A catchup's topic             | Notes, or questions to ask where it's bare | The topic, the other topics, the feeling, records |
| A performance entry's notes   | What they did and what came of it          | The title, good or bad, themes, records           |
| A meeting's notes             | Notes, or an agenda where only titled      | The title, records                                |
| A comment                     | One short observation                      | Nothing else                                      |
| Each written part of a review | That part                                  | The other parts, the records inside its period    |

- What is already written is built on, never ignored. Outside a review it waits for a title or a few words.
- It never says something happened that isn't written. With nothing typed yet, a meeting or a topic gets questions
  to ask, and the server drops any other line: an old record told back as today's would be a false note.
- For someone kept Offline, or signed out, pressing it asks for Sync first. The rules above hold for it too.

`POST /api/persons/<id>/drafts` with `{ kind: 'prepare' | 'notes' | 'review' | 'field', field?, about?, today, notes?, start?, end?, ai? }` answers
`{ draft }`.
