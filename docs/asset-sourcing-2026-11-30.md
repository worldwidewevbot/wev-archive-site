# Asset sourcing — November 30, 2026

Applied updated Asset Needs instructions. Source evidence and before snapshots are retained privately under workspace artifacts/2026-11-30/website-asset-updates/; no credentials or private browser state are published.

## Resolved sources

- Japan: supplied World Wide Wev ’24 Tour flyer. User explicitly replaced 2023 debut entry with 2024 tour; visible flyer dates June 7–22. Stable item ID retained, displayed title/year/date corrected.
- Sammy Virji: supplied RA image, verified Feb 1, 2024, Elsewhere; event https://ra.co/events/1775257 . Image downloaded successfully via the normal browser; CLI fetch had returned 403.
- First LA headline: exact March 16, 2024, SPEED.STAR flyer from https://ra.co/events/1869513 . SoundCloud recap image was researched but not substituted for the flyer.
- Summer tour: https://www.instagram.com/p/DLYDnDRRxkD/ — first-party 2025 poster and companion image hosted locally.
- PHYLO tee: https://phylo-label.com/products/phylo-wev-re-mesh-reflector-print-oversized-t-shirt — original product gallery.
- PHYLO vinyl: https://phylo-label.com/products/phylo-compilation-vinyl-n-1-new-decade — official New Decade compilation cover/product photo; product credits name wev.
- Highsnobiety/adidas: https://www.instagram.com/reel/CjGfg4MsdYd/ — artist caption explicitly identifies campaign and song.
- ZOZOVILLA SS22: https://www.instagram.com/reel/CdMK32jvJ0G/ — artist caption credits ZOZOVILLA, BACK Co., Ltd./Naruki PHYLO and wev/Nick AM.
- Marc Jacobs: https://www.instagram.com/p/C-awU-Wuer3/ — official brand campaign/audio; original date August 8, 2024 replaces highlight date.
- BBC/G-Shock: https://www.instagram.com/p/CtaDUtFNBXh/ and https://www.bbcicecream.com/blogs/news/bbc-g-shock-launch . Existing supplied film retained; original campaign links added.
- GU Japan: public artist placements highlight https://www.instagram.com/stories/highlights/18007011839467552/ . Matching story explicitly labels “hash joint” with birocratic for GU Japan. No standalone permalink exposed; locally hosted browser-source capture (VP8/Opus WebM), derived from original displayed 15-second story, with original highlight link. Video and audible audio verified before publishing.
- Heaven: https://www.instagram.com/p/Cfo16FEJJch/ — official July 5, 2022 campaign for July 7 online archive sale. Matches supplied film. Credits perfectchao/wev and Lord Stingray; replaces 2024 highlight date.
- Toyota/Paralympics: supplied original MP4, local player/poster with video and audio verification.
- Rocket League: https://www.instagram.com/p/DVy-A5FFcid/ — first-party flag screenshot and embedded announcement.
- Selected fliers: eight verified original posters, with gallery/lightbox.
- Forbes: recovered the remaining grid hero from the artist’s original announcement https://www.instagram.com/p/DDxa4zDTBYM/ ; existing Forbes article link retained. Only the magazine item still has a placeholder image.

## UI and verification

Instagram blocks accept only Instagram post/reel shortcodes, render native public embeds and an original-post fallback. Four embeds rendered successfully without login. Grid images use local static posters; no MP4/WebM URL is passed to an img. Public content stays published; old browser drafts cannot override it. CMS supports the added block type. Project detail tolerates absent optional project fields; Escape closes only the topmost gallery overlay.

Browser QA covers all 15 changed sheet entries, grid thumbnails, project open/close, local media playback, galleries, old-draft non-resurrection, desktop and mobile. Existing licensing data is unchanged. Only magazine photo scans remain dependent on Wev.
