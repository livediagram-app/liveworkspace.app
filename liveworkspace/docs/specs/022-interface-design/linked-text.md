# Links in written text

Status: shipped (Work Tracker 2095)

## What

A web address in a comment is a **link**: click or tap it and it opens in a new tab. It works the same in every app's
comments, in the Inbox and in a form's descriptions, from one shared reader and one shared component. Links are found
when the text is drawn, never when it is saved: a comment stays the plain text it was written as, so one posted before
this, a reply, and one an assistant wrote through MCP or the CLI all have theirs with no edit.

## What becomes a link

- **An address**: `http://` or `https://` in any case, or a bare `www.` name (opened as https), starting where a word
  could start.
- **A Markdown link**: `[words](address)` shows its words, linked to the address. Nothing else of Markdown is read.
- **Not the punctuation after it.** Full stops, commas, quotes, a closing bracket and Markdown's `*`, `_` and `~` at the
  end belong to the sentence. A bracket the address opened itself stays (`.../Link_(film)`).
- **An address cut short is text.** Where a preview ends in an ellipsis partway through an address ("https://exam…"),
  that address would open somewhere else. The index keeps a comment's first 500 characters; where it cut them, the
  words end in an ellipsis too.

## What never does

Comments are written by other people, and an address in one is a place they are sending the reader.

- Only **http and https**. `javascript:`, `data:`, `file:` and every other scheme stay as written, inside Markdown too.
- Never an address with a **user name or password** before its host: `https://bank.com@other.com` opens other.com.
- Never a Markdown link whose **words are another site's address**: `[https://bank.com](https://other.com)` reads as
  written, each address its own link.
- An address ends at a character nobody can see or one that reorders text.
- An address over 2,048 characters is text.
- The text is **never made into HTML**: it is drawn as text, with a link element for each address.

## How a link looks and behaves

- Underlined, in the brand colour in the app's chrome; on a coloured bubble (a chat bubble, a canvas card) in the
  bubble's own text colour, so its contrast is the text's in light and dark.
- A long address breaks onto the next line, so it never widens a comment on a phone.
- Tab reaches it, with an outline in its own colour; Enter follows it.
- It opens in a new tab with `noopener noreferrer`. A form's links add `nofollow`, since a form can be public.
- Following it is only that: the press never reaches the comment, card or canvas element around it, so it opens no edit
  or reply and selects or drags nothing. A right-click opens the browser's own menu, which can copy the address.
- A comment's **mentions** are chips beside its links. An `@handle` inside an address is part of the address.

## Where

| Place                                                                                                           | Links |
| --------------------------------------------------------------------------------------------------------------- | ----- |
| Comment threads and replies in livediagram, liveplanner, livedocuments, livedesign, liveknowledge and livesites | Yes   |
| liveplanner's card layouts: the chat and story, and the newest comment on the Conversation tile                 | Yes   |
| liveknowledge's page comments, and an open comment's line in Needs Attention                                    | Yes   |
| A canvas comment card's bubbles, and while presenting                                                           | Yes   |
| The Inbox's reading pane, and a comment quoted in an item's History                                             | Yes   |
| liveplanner's form, section and block descriptions                                                              | Yes   |
| A preview that is itself a button, a link or a row to press: a closed thread's line, an Inbox row, a page note  | Text  |
| An Inbox notice (a toast with its own link), emails and exports                                                 | Text  |

livehuddle has no comments. What it shows of other apps' (the Inbox, History) has links as everywhere.

## Not in scope

- Bold, lists or any other Markdown in a comment.
- A card or picture for a link in a comment.
