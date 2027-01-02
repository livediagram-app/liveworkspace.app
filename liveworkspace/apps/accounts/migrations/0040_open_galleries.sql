-- The gallery of a person's own space is the space's (liveworkspace/docs/specs/003-accounts/own-space.md "The gallery").
-- Additive only.

-- When its person was told that the others in it will see the pictures they had before it was shared. NULL: not yet, or
-- nobody else is in it.
ALTER TABLE own_space ADD COLUMN gallery_told_at INTEGER;
-- When their pictures were last opened to the space. NULL: never.
ALTER TABLE own_space ADD COLUMN gallery_opened_at INTEGER;
CREATE INDEX own_space_gallery ON own_space (COALESCE(gallery_opened_at, 0));
