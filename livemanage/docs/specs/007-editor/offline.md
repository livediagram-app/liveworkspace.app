# Offline

A person can be kept in one browser only: Take Offline moves them there and out of the account, Sync puts them back. The file
follows the same rules as on the server, because the same code runs on it (`@livemanage/person-file`).

Someone signed out can keep people here too, and nothing of theirs is saved anywhere else. They still find them under Offline
in the Explorer, as with every app: liveworkspace is told each one's name and when they changed, for 45 days, and no record
(one-explorer.md "Offline on liveworkspace.app"). For that `/new` and the page of someone kept here fetch the guest's token
first. Someone just added is listed at once: a named person is never a blank file. livemanage's own API still answers accounts only.

New Person opened from someone kept here starts Offline too.

Neither move ever loses the last copy. Take Offline writes this browser's copy before the account's goes; if the answer is lost it
looks again, and keeps both when it can't tell, saying so. Sync tried again after a lost answer finds its own upload instead of
making a second person.

A change made while someone moves, in this tab or another of the same browser, waits for the move and is then made where they
are, and a change goes to where they are even from a tab no one told. Two tabs never move one person at once. Their page in
another tab follows them, and a change made over an older copy is shown against the newer one, as between two people. It is the
editors' shared rule (`@liveworkspace/workbench/lib/offline/item-moves`).

Offline there is no sharing, team, automation, snapshots or email. Connected files show once there is a connection.
Taking someone offline says first that it removes them from your account and every other device. It is their owner's alone, from
the person's More menu or their menu in the editor's Explorer. Nothing is left on the server: a pass from before opens nothing and
starts no empty file in their place.
