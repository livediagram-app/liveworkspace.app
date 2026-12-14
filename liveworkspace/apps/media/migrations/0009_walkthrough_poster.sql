-- Poster frames (liveworkspace/docs/specs/006-media/walkthroughs.md "Poster frames"; Work Tracker 1683): whether a
-- screen recording has its poster, one JPEG frame stored at walkthroughs/<id>/poster, which the Walkthroughs list shows
-- as its preview. Every row recorded before has none (0), and shows its cover.
ALTER TABLE walkthroughs ADD COLUMN poster INTEGER NOT NULL DEFAULT 0;
