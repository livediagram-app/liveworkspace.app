-- A site's link (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A site's link"): a share link livesites
-- makes to show a file live on a website. It names the site it was made for, is always at the view level, and its
-- app answers it with content alone. Only adds a column; every link there is stays as it was (null).
ALTER TABLE share_links ADD COLUMN site_id TEXT NULL;
