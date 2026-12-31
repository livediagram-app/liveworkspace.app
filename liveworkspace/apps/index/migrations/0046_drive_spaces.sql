-- One kind of Google Drive sync, a space's (liveworkspace/docs/specs/005-drive/drive.md "Moving a My Work sync"): each
-- person's own sync is their My Work's now, so its flag joins the spaces' under My Work's id (`my_<accountId>`), and the
-- index goes on signalling it from the first request. Only copies rows: `drive_people` is left as it was, read by nothing
-- but the purge of a closed account, so going back finds every flag where it was. Running it again adds nothing.
INSERT INTO drive_teams (team_id, since)
SELECT 'my_' || person_id, since FROM drive_people WHERE true
ON CONFLICT DO NOTHING;
