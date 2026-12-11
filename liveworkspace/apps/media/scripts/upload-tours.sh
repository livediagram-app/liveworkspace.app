#!/usr/bin/env bash
# Puts every app's tour into the media bucket (liveworkspace/docs/specs/006-media/tours.md "Where the files live"), by
# hand, once per new cut. The folder holds only the final cut of each tour, flat: <folder>/<name>.mp4 (the 1080p cut
# with music), never older versions. Every file is put, none skipped; a missing one stops the run before anything is
# sent.
#
#   liveworkspace/apps/media/scripts/upload-tours.sh ~/Code/Videos/tours            # production's bucket
#   liveworkspace/apps/media/scripts/upload-tours.sh ~/Code/Videos/tours --staging  # staging's
#
# The names here are the files TOURS names (packages/marketing-site/src/lib/tours.ts); its test holds the two equal.
set -euo pipefail

TOURS=(
  livediagram-intro-5
  liveplanner-intro-1
  livedocuments-intro-2
  livedesign-intro-1
  livehuddle-intro-2
  liveknowledge-intro-1
  liveworkspace-intro-2
)

folder="${1:?usage: upload-tours.sh <folder> [--staging]}"
bucket="liveworkspace-media"
[[ "${2:-}" == "--staging" ]] && bucket="liveworkspace-media-staging"

for name in "${TOURS[@]}"; do
  [[ -f "$folder/$name.mp4" ]] || { echo "missing: $folder/$name.mp4" >&2; exit 1; }
done

cd "$(dirname "$0")/.."
for name in "${TOURS[@]}"; do
  echo "putting tours/$name.mp4 into $bucket"
  corepack pnpm exec wrangler r2 object put "$bucket/tours/$name.mp4" \
    --file "$folder/$name.mp4" --content-type video/mp4 --remote
done
