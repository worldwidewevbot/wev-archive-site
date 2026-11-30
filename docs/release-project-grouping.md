# Release projects and video chronology

Updated 2026-11-30 at Wev’s request.

The archive groups album/EP singles into their parent release. HERO, feel everything, start something, OST, hot, and dusk contain their respective single history, source/listening links and artwork. Original entry records are retained in `relatedEntries`; the visible history is in `project.body`, links in `project.links`, artwork in `gallery`, and music video in `blocks`. Selected-work flags transfer to the parent; licensing tracks remain unchanged. Distinct remix releases, placements, merchandise and live shows remain separate projects.

Video records require a date: use a performance date explicitly given in the title; otherwise use YouTube’s public publication date. `publishedDate` preserves the upload date and `dateSource` documents the basis. Month-only titles remain month precision. `mergeArchiveItems` must carry the date into generated cards before sorting; never replace it with a generic “video” year.

Verification: actual rendered grid order, 14 positive video sort dates, one card per grouped release, child histories visible in project details, preserved music-video embed, desktop/mobile open-close, legacy draft cannot restore duplicate cards, zero page errors. Evidence and repeatable regression script are in the private workspace artifact directory `artifacts/2026-11-30/website-release-consolidation/`.

## One event, one archive card

Nov 30 follow-up: video records may reference a canonical live event with `archiveItemId`. The archive suppresses that video's synthetic card while the canonical item is visible, keeping the source playlist intact. The event carries `archiveVideoId`, preserving membership in the Video filter as well as Live. An album's supplementary set embed does not make the album itself a second video-set project. Unattached videos get a complete project detail and watch link.

Local YouTube posters are downloaded from verified 1280×720 `maxresdefault` images and saved as WebP under `assets/video-thumbnails/`. If future sourcing needs a 4:3 fallback, crop only YouTube's known padded 16:9 area before use. Do not upscale hqdefault images or mistake a different event with the same incorrectly attached video for a duplicate: SPEEDSTAR X-2 (27 September 2025, verified on its original poster) is distinct from the 16 March 2024 Fountain LA set.

Normalize display titles to project names, keeping source captions and links as provenance. The former undated `goods-system` card was folded into the dated OST vinyl entry, preserving its original record, image and storefront link.
