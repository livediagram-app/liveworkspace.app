-- An organisation's allowed email domains (liveworkspace/docs/specs/003-accounts/organisations.md "Restrict Members",
-- owner 2026-12-12): with any set, only an address on one of them may join a team in it, by invitation, join link,
-- accepting an invitation or a join request. None set: anyone may, as before. People already in stay; a team moving in
-- keeps its people. Written by hand.
CREATE TABLE organisation_domain (
  organisationId TEXT    NOT NULL REFERENCES organisation (id),
  -- Lower case, no "@": "justeattakeaway.com".
  domain         TEXT    NOT NULL,
  createdAt      INTEGER NOT NULL,
  PRIMARY KEY (organisationId, domain)
) WITHOUT ROWID;
