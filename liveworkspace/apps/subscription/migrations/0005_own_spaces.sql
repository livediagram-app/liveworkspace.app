-- A person's own space (liveworkspace/docs/specs/003-accounts/own-space.md): what was kept under the person (`p:<id>`) is
-- kept under the space made for them (`t:my_<id>`) once their account is converted. Only adds: the Worker from before it
-- reads and writes none of these.

-- Which space is each person's own. No row: the one made for them, `my_<person_id>`, its rows still under `p:<person_id>`.
CREATE TABLE own_spaces (
  person_id TEXT PRIMARY KEY,
  -- `my_<person_id>`, or a new space once someone took them out of that one.
  space_id TEXT NOT NULL,
  -- When the rows under `p:<person_id>` became `t:my_<person_id>`. Null: they have not, and this row only points.
  converted_at INTEGER
) WITHOUT ROWID;

-- What each row was before its account was converted, so it can be put back exactly, also where two rows' counts were
-- added together. Written in the batch that converts, and gone in the one that puts back.
CREATE TABLE own_space_undo (
  person_id TEXT NOT NULL,
  -- The table it was in.
  tbl TEXT NOT NULL,
  -- `p:<person_id>`, or `t:my_<person_id>` for one already there.
  owner TEXT NOT NULL,
  -- The rest of its primary key, or '' for a table with one row an owner.
  id TEXT NOT NULL,
  -- Its other columns, as JSON.
  was TEXT NOT NULL,
  PRIMARY KEY (person_id, tbl, owner, id)
) WITHOUT ROWID;

-- Whose subscription at Stripe may still name the space the other way. Written with the rows, and gone once Stripe has
-- taken the name, so a crash or an outage between the two is made up for by the sweep.
CREATE TABLE own_space_stripe (
  person_id TEXT PRIMARY KEY,
  -- When it was last tried: the longest ago goes first.
  tried_at INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
