# Archive drafts and grid thumbnails

## Public content must stay published

`loadArchive` fetches `data/archive.json` without the browser cache and never automatically applies localStorage. An old `wevArchiveDraft` used to overwrite the entire newly published archive on every load, resurrecting deleted entries and old artwork. Preserve legacy drafts for explicit recovery; do not silently delete them or make them the public source again.

New drafts use `{ version: 1, base, data }`, where `base` is the original published JSON snapshot. The editor can explicitly restore only a matching-base draft. Old/stale drafts can be downloaded; first autosave preserves a stale draft in `wevArchiveDraftRecovery`. Publishing checks repository content against the loaded baseline before writing, so a long-open editor cannot overwrite a newer deployment. GitHub's SHA check still handles a concurrent change between read and write.

## Grid media is distinct from project media

Grid `<img>` elements must never receive MP4 URLs. Prefer explicit thumbnail, video poster, YouTube thumbnail, then image media. Four Nov 29 supplied videos have locally generated WebP posters. Video players also use the posters. The selected-flyers card uses its first real gallery image.

For any asset/data update, test the actual grid as well as project detail. Regression coverage must include:
- A browser seeded with a pre-update legacy draft: every requested DELETE title remains absent, and saved draft bytes remain available for recovery.
- No MP4-backed grid images; new local grid images decode; YouTube cards use thumbnails.
- Grid → project → close on desktop/mobile.
- Explicit current-draft restore, stale-draft refusal, and stale-publish refusal (mock the GitHub API; never write during tests).

Nov 29 evidence and browser regression script are preserved privately under workspace artifacts/2026-11-29/website-grid-fix/. Local tests passed; deployment results recorded there. App/CSS URL versions are bumped with this repair so refreshed HTML requests the repaired scripts.
