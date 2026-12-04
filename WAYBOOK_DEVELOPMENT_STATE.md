# V5.1.5.3 — UI refinement

Food preview is personal view-only state keyed by day and journey mode. It reuses selectPreviewFood for projection only; no writes, no history entries, no scheduling or publishing. One temporary food choice per day/view, cleared by actual itinerary edits. Existing optional groups remain independently previewable. Live Maps display remains 10-minute local memory.

# V5.1.5.2 — Final navigation and route display correction

Production frontend correction on top of V5.1.5.1; no backend or schema change. New liveRouteDisplay552.ts is a transient view adapter only, not another routing engine. calculateLeg is the existing single calculation point; it emits successful route results for display. The map is keyed by date, event IDs and resolved location signatures, filtered by route mode; no persistent storage, export, publishing or API-response reuse. Data expires after 10 minutes and on logout/reload. RouteLink552.tsx displays compact direction icons and clearly attributed preview values. Restaurant display resolves each option independently; main route uses selected option data. For unselected alternatives, exact links are available where both points are known, while branch route details remain subject to existing selection rules. Same-slot alternatives are not connected. Adjacent food-choice groups remain unsupported for automatic route resolution. Independent manual durations are still saved through the existing fields, and existing scheduling logic is unchanged.

# V5.1.5.1 — Restaurant save correction

- Frontend correction only; no schema/backend change. Maps directions/durations remain temporary previews. Publishing remains explicit.

# V5.1.5 production correction

Baseline: V5.1.4. Frontend only. Pending TravelRoute duration is null, legacy omissions normalize to null. Restaurant-specific route records retain independent modes and notes. Maps results are preview-only. Existing administrator, publish, and recovery mechanisms retained. Real-world V2/V3 JSON not supplied; test with actual file before publishing. No live deployment performed.

# Waybook V5.1 production integration candidate — 2026-12-02

Authoritative frontend baseline: `waybook(2).rar` plus V5.0.4, V5.0.5, V5.0.5.1, V5.0.5.2, V5.0.5.3 installers in order. Authoritative production dispatcher: user-provided `lastestcode.gs`. Latest beta AI/Maps backend: V5.0.5.2 ZIP. The patch changes only the manifest-listed frontend files and documentation; complete backend scripts are supplied separately. Local preview remains intact. Existing GitHub Actions Pages workflow unchanged.

## Production architecture

`App.tsx` mounts the dedicated `AiLocalPanel` only with a real 12-hour admin session, cloud loaded, and the existing GitHub Pages origin. The same actual working itinerary feeds full-trip context, selected-date proposals, and the existing manual editor. Date changes, fixed reservation constraints, event IDs, photos, videos and existing route data are protected. AI confirmation validates the current day before updating; publishing still uses existing `publishCloud` with revision check, galleries and push preferences. `mapsCloudTest.ts` routes production requests through `driveCloud.ts` with the existing admin credential. `Code.gs` enforces server-issued admin sessions for production AI/Maps; `WaybookAI.gs` independently checks the production session. No paid-service responses enter public write receipts; production cloud conversation sync denied. Local beta authentication remains isolated.

`aiProductionCommit.ts` converts a calculated proposal into a persistable plan, retains known pre-existing routes, selected Place IDs, accepted search strings, existing event metadata and fixed appointments, and marks newly fetched routes as pending rather than storing API response content permanently. Preview discloses the actual saved plan. Pending route mode and Place ID survive JSON validation, and external Google Maps directions are available for resolved endpoints. The original manual editor remains separate; pending restaurant selection may retry known routes and then retain the chosen option without saving fresh API details.

Admin draft is stored separately on this browser with expected cloud revision and offered for recovery after login; conflict does not overwrite newer shared data. Local browser history is not encrypted, and the existing same-device working itinerary behaviour is retained. No new cloud chat sharing. Existing PWA update workflow unchanged except the visible V5.1 version label.

## Release gate

V5.1 source candidate prepared and checked in static/mocked/pure utility tests only. No live deployment, real React build or browser/production publishing verified here. User must perform build, administrator access/expiry, one AI edit and real publish smoke test. Preserve all accepted beta functionality, family passcode, media, social, push, fixed reservations and original manual workflow. Use the emergency Script Property `WAYBOOK_AI_PRODUCTION_DISABLED=true` if production AI needs disabling. No further feature expansion before release.

Deferred: private cloud sync, document attachments, broad multi-day edits, automatic resolution of upstream pending route prerequisites, more elaborate animations, long-term route data design and comprehensive live device regression.

## V5.1.1 source candidate

Production uses the existing admin session and publishing mechanism. Manual location/timing and Food add controls now receive production callbacks. Manual structural edits preserve optional pairs, media and unrelated route data. Maps preview is temporary; Place IDs, administrator-entered text and preferences can be retained. The V5.1 notification sender completed; device delivery remains unverified. Private cloud chat sync remains deferred.

V5.1.2: session-only itinerary history, ordinary route recovery from snapshots. Branch/food route recovery remains manual. No notification subscription changes.


## V5.1.3
- Explicit optional first-stop departure anchor (zero stay); recalculate known routes, flag unknown routes and fixed conflicts.
- ADMIN_EMAILS allowlist, per-email sessions and per-account local chat/draft keys; cloud conversation sync stays disabled.
- Stable bell during verification, local push receipt diagnostics and repeated app-update alert request.
- Live browser, multi-admin publishing conflict and notification delivery tests required.

## V5.1.4
Export specification lives in src/utils/aiExport514.ts. Update it whenever persisted schema or feature rules change. AI full export uses existing waybook-full-backup-v1 plus top-level waybookPlanningGuide. Parser ignores metadata. Existing full backup and sharing are unchanged. Backend remains V5.1.3.

## V5.1.5.4
Frontend stability patch on V5.1.5.3. Reuses existing branch topology and restaurant projection, adds per-stop preview map and scoped pending route retry. Live estimates remain device-local and expire after ten minutes. No new schema or Apps Script changes. Consecutive restaurant-choice groups are deferred. Full Bun build and live device acceptance remain outstanding.

## V5.1.5.5 operational hotfix candidate
V5.1.5.4 architecture remains frozen. Uses browser-local, server-issued admin credential bound to same family login; restored only after non-billable existing Maps usage server validation. Stored session increases same-origin storage exposure, not a Google OAuth token or password; use trusted private device and explicit lock/logout. Server revocation on offline family lock is best-effort, local removal immediate. Push registration reconciles full existing browser subscription after build/key change and missing registration; no automatic permission prompt or subscribe. Live route estimates remain in memory, expire after ten minutes and are not published; counts distinguish stored versus live. Publish retains atomic full JSON and conflict checks, avoids no-op, repeated confirmed photo uploads and unchanged cache writes. No Apps Script modifications. Full production build and physical-device push/auth/latency tests outstanding.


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


## V5.1.5.10 — Notification lifecycle only
Baseline: exact V5.1.5.9 App.tsx. The notification effect previously called the foreground pull, whose cloudBusy transition invalidated the effect and caused a retry loop. Silent notification pull preserves the existing request lock and draft guards. Readiness waiting uses a cancellable timeout; no recurring network loop. No changes to route persistence, JSON schema, authorization conditions, publishing or backend. Live device acceptance pending.


## V5.1.5.11 — Administrator handoff and itinerary publishing
Frontend only is compatible with existing backend; optional guarded Code.gs preparation for same-account session revocation. Full JSON publication retained; no change to route commit, media/video registry, cloud read-back or notification lifecycle. Actual deployment and timing unverified.
