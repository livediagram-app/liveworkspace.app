# Telemetry

Anonymous events from a fixed list, in `@livemanage/api-schema` (`telemetry.ts`). An event is a category, an action and a type,
each a word from the list. The service refuses any other word, so a name or a note can't be sent. There are no ids, dates,
ratings or sentiments: which kind of record was added is counted, never whether a performance entry was good or bad.
