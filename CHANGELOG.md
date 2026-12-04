# V5.1.5.5 — Operational hotfix

- Resume an unexpired administrator credential across reloads on the same family login, with server revalidation. Explicit logout and family lock clear it; no expiry extension.
- Reconcile existing push subscription (including encryption keys) after a new build, and retry missing cloud registration without automatic unsubscribe.
- Nonblocking Maps loading bubble with restaurant batch progress; separate stored and live route counters.
- Skip no-op publishing, reuse confirmed photo uploads within the current app session, cache only changed photos, preserve exact photo-ID associations even with partial downloads, and show publish progress. The complete atomic itinerary snapshot and backend version conflict checks are unchanged.

# V5.1.5.3 — Compact restaurant cards and personal preview

- Restaurant options show mode icons, inline directions and a single saved or live estimated duration. Detailed directions appear in Day Route.
- Personal restaurant preview reuses selectPreviewFood; opens Day Route and synchronizes Timeline without modifying itinerary, scheduling or publishing. Cancel restores original display. One preview per day/view; itinerary changes clear previews.
- Live route estimates remain temporary and are never persisted.

# V5.1.5.2 — Navigation and route display correction

- Distinguish location-only map pins from compact origin-to-destination directions icons on Timeline, Day Route, restaurant cards, and route editors. Links use precise saved Place IDs where available; no new Maps API requests are made by links.
- Show user-initiated, successful Maps route results on the matching itinerary connection/restaurant, including after closing and saving the editor. Display only in memory on the requesting device (10-minute expiry, cleared on logout/reload); never include in itinerary data, backups, publishing, or automatic scheduling. No reuse of previews to skip API calls.
- Keep pending/verified route fields and manually authored instructions separate. Route notes/durations that are independently verified continue to be saved using the existing editable fields.
- Retain optional group geometry, shared mode displays, branch selection, restaurant options, fixed reservations, authentication, photos, and publishing architecture.
- Update the AI guide version, with no schema changes.

# V5.1.5.1 — Restaurant save correction

- Confirm Maps display name, preserve same-place routes, separate lookup draft from saved location, propagate actual save result.

# V5.1.5 — Restaurant editor and pending-route compatibility

- Individual restaurant form editor, selection/clear and delete; Maps location search and per-option route previews.
- Nullable route duration; missing durations normalize to null, and known modes/notes remain intact.
- Adjacency checks, fixed-reservation import protection, updated AI planning guide.
- Live Maps previews remain temporary; manually verified minutes and instructions may be saved.

# Changelog

## V5.1.0 — production integration candidate
- Integrated the dedicated AI assistant into the real App, retaining a separate manual editor and full-trip context. AI bubble opens/closes via the existing circular reveal, only for a real admin on the production origin.
- Production dispatcher authenticates paid AI/Maps with real 12-hour server sessions, binds AI payload credentials to the authenticated outer token, rejects production conversation cloud sync, and keeps private replies out of public receipt polling/cache.
- Confirmed AI changes apply to the actual selected date with stale-day, fixed appointment and ID validation. Explicit existing publication remains required for family devices.
- Added same-revision browser draft recovery, direct navigation and pending route Map links; restored Place ID, route preference and schedule anchor fields in standard validation.
- Fresh Maps details remain preview-only. Actual saved schedule is disclosed and may contain pending times; existing user routes and selected place IDs retained. Pending restaurant selection reuses the known route retry path; manual editing remains separate.
- V5.0.5.3 route prerequisite guidance, exact location-result link, V5.0.5.2 transport edits, duplicate prevention and 100-request development limit retained. Existing Pages workflow not changed.
- Supplied full current Code.gs, WaybookAI.gs and WaybookMaps.gs, backup installer, local restoration script and tests. Production not deployed or browser-certified.

## V5.0.5.3
Named route prerequisites and direct navigation; exact Google Maps result links.
## V5.0.5.2
Existing transport change operation, duplicate protection, MRT preference and admin checks.
## V5.0.5.1
Automatic date selection, direct itinerary navigation and circular bubble transitions.
## V5.0.5
Dedicated assistant, full-trip state, local draft persistence and intelligent search.
## V5.0.4
Connected AI, web sources, scrollable chat and richer transit.
## V5.0.3
Conversation memory and recovery.

## V5.1.1 — Production editor integration correction

- Reconnected manual location and timing tools and the Food event add-restaurant panel.
- Group-aware reorder and safe cross-day transfer of unrelated activities; invalidate affected route edges.
- Pending-route review, map-result verification links, manual selected-food route synchronization and preserved video gallery.
- Push investigation: V5.1 sender logged 5/5 provider acceptance, no delivery receipt; subscription logic unchanged.
- No backend changes. Maps content remains temporary; live build and browser acceptance remain required.

## V5.1.2
- Recover matching saved ordinary routes when adjacency returns; add explicit recovery from published baseline and session undo/redo.


## V5.1.3
- Explicit optional first-stop departure anchor (zero stay); recalculate known routes, flag unknown routes and fixed conflicts.
- ADMIN_EMAILS allowlist, per-email sessions and per-account local chat/draft keys; cloud conversation sync stays disabled.
- Stable bell during verification, local push receipt diagnostics and repeated app-update alert request.
- Live browser, multi-admin publishing conflict and notification delivery tests required.

## V5.1.4 — AI export compatibility
- Upgrade planning metadata from 4.6.2 to 5.1.4 using actual V5.1.3 itinerary types and validators.
- Add AI 智慧完整匯出: existing full-backup envelope plus current feature guide. Ordinary full backup and import validation unchanged.
- Include unused features, schema, examples, route rules and media-preservation instructions. No backend changes.

## V5.1.5.4 — Route summary and branch preview refinement
- Highlight live route duration in Day Route; compact instructions retain actual transit facts and entrance/exit references.
- Walking links use valid location fallback and explicit legacy walking preference.
- Separate alternative restaurant legs with borders and filter using effective optional selections.
- Allow independent restaurant previews across multiple nonadjacent meals; current-path or all-pending route search.
- No backend, persistence or schema changes. Adjacent Food-option groups remain unsupported.


## V5.1.5.6 — Routing operational correction
- Confirming an ordinary event location starts incident-route previews for all neighboring restaurant and optional alternatives, without committing Maps results or altering unrelated saved routes.
- Transit uses confirmed end, planned end, inferred start + stay, or a labelled representative 12:00 Taiwan departure. No exact arrival promise.
- Actual returned transport modes are displayed; fixed reservations and existing 10-minute transient display remain unchanged.
- Verify changed location after four restaurants, optional branches, unknown departure, mixed walking/bus/MRT, partial failure, and preservation of saved routes.

## V5.1.5.7 — Data Integrity Hotfix (2026-12-04)
- Accepted itinerary edits require a verified local draft write; failed saves no longer report success. Matching-version drafts restore automatically; stale drafts remain recoverable without overwriting newer cloud data.
- Daily saved-route editor supports independently authored ordinary, optional and restaurant-specific routes, without persisting restricted Google Maps live results.
- Blank events can be inserted with pending routes. Move/copy/delete/reorder preserve unrelated routes and fixed reservations. Export/import uses the saved itinerary, not live previews.
- Publish captures and validates the committed itinerary, skips unchanged content and compares the actual cloud snapshot before reporting verified success. Optional separately guarded Code.gs replacement verifies backend writes before notification; only install against an exact matching server baseline.
- Local/mocked regression tests only: real production build, cloud read-back, and second-device verification remain required. No automatic permanent Google Maps route storage or consecutive food-to-food extension.

## V5.1.5.8 — Reliable Save & Publish (candidate)
- Ordinary accepted itinerary edits, AI commits, import and Undo/Redo use a single verified local journal write. History persists across reloads until verified publication, up to 30 entries and a 700,000-character history budget; storage pressure can reduce retained history without truncating the itinerary. Concurrent local draft changes are detected before save/publish.
- Pending photo/memory edits are staged in IndexedDB and the journal retains only their references. Copied published media and imported backup references persist without duplicate uploads. Draft recovery is account- and cloud-version-scoped. Undo/Redo remains itinerary-only.
- Publish uses the committed draft, retains version-conflict protection and uploads new media only. Existing backend gets one client read-back; a matching verified backend can read back within the server lock and return a verified receipt, avoiding a duplicate network request. No-op publish does not notify.
- Clear success/failure states; Maps calculation is still explicitly a temporary preview, not a saved route. Independently authored or appropriately licensed route data remains durable. No provider/JSON schema migration, no automatic publishing.
- 20 fixture/source-handler and mocked-cloud checks plus four optional server mock checks passed; six modified TS/TSX files syntax-transpiled. No full Bun build, live browser/IndexedDB/Drive or mobile delivery test.


## V5.1.5.9 — Authorized API Route Commit (release candidate)
- Conditional release: only deploy if the routing provider agreement expressly permits retaining, exporting, and sharing the returned route data, including required attribution and applicable retention conditions. Standard Google Maps Routes API terms do not establish that permission.
- Existing JSON schema, local verified journal, undo/redo, Drive publication and server interfaces unchanged. Location confirmation calculates incident routes against a candidate day and saves successful owner-specific results and the location in one verified local commit; failed legs remain pending. Restaurant calculation populates editable records; Save commits them. Batch review adds explicit Save for calculated rows, without changing preview selections. AI retains only matching fresh calculated records or existing approved records.
- 15 targeted route-commit tests and 20 prior integrity checks pass with mocked API, storage, and cloud. Actual production Bun build, live provider, Drive and second-device acceptance remain outstanding. Adjacent food-choice groups remain unsupported. No backend changes.


## V5.1.5.10 — Phone notification sync hotfix
- Notification-triggered cloud reads use the existing silent guarded pull, without toggling the global busy state or emitting a duplicate background-update banner.
- One network attempt per notification effect; local readiness waits use one cancellable timeout, failures require an explicit retry. Show a small accessible rotating indicator during the attempt.
- No change to save journal, route commit, export, publishing, backend, or existing provider authorization requirements.


## V5.1.5.11 — Administrator handoff and itinerary publishing
Fresh cloud check at admin login, verified clean-draft retirement, archive conflicting journal, local-only save history, guarded itinerary-only publication, quiet session check on focus/60s. Optional backend session revocation.
