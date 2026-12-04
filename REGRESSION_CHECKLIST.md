# V5.1.5.3 acceptance

- [ ] Restaurant cards show summary only and no turn-by-turn text.
- [ ] Preview opens Day Route with correct restaurant and branch-specific routes; Timeline shows concise route without duration.
- [ ] Cancel restores actual selection; re-open details to inspect other options.
- [ ] Actual selection, fixed reservations, media and published JSON unchanged by preview.
- [ ] Live estimates expire as before.

# V5.1.5.2 — Navigation and route display checks

## Automated checks on reconstructed V5.1.5.1 production baseline
- 9 previous V5.1.5 and 5 V5.1.5.1 regression checks passed.
- 14 new checks: ordinary/unknown-mode links; invalid/non-adjacent edges; independent restaurant endpoints; optional × restaurant and optional × optional combinations; display after saving; verified place change; transport change; stale parent route isolation; export isolation; Timeline/Day Route distinction; preview expiry/logout; actual calculateLeg with mocked response/failure.
- 4 mocked component-render checks: restaurant card directions and estimate; unresolved optional Timeline links; selected optional Day Route with time/Timeline without time; ordinary Day Route. These are not real browser screenshots or layout checks.
- 15 TypeScript/TSX files passed syntax/transpile checks; new pure route presentation helper passed strict TypeScript checking.

## Live acceptance (required before declaring final)
1. Verify the corrected restaurant's saved Place ID. Calculate inbound/outbound and save; reopen the card without reloading. The matching Google Maps estimate should appear with the original query time and an unsaved label. The other restaurant's card must remain independent.
2. Tap the location pin (one point), incoming direction icon (prior point → restaurant), outgoing direction icon (restaurant → next point).
3. Try ordinary and optional routes; verify exact branch endpoints and no route between alternatives in the same slot. Timeline hides journey durations; Day Route shows them. Check on narrow phone screens.
4. Independently verified route duration/notes can be entered in existing fields; save, refresh and confirm they persist. A Maps preview alone does not enter the saved JSON or affect persistent schedule.
5. Reload or log out: temporary Maps results disappear. Confirm saved routes, fixed reservations, and images remain.
6. Run build on actual repo and confirm GitHub deployment, installed PWA version, and family view.

# V5.1.5.1 — Restaurant save correction

- Verify Maps result fills name after confirmation; save, reopen, export. Same Place ID preserves routes; different Place ID marks pending. Rejected saves show error; fixed bookings retain selection and location.

# V5.1.5 regression checklist

Automated source-level checks: pending and omitted durations, invalid routes, fixed anchor, independent restaurant edits, selection and clear, export round trip, temporary Maps preview stripping and archived itinerary validation. Run `node test_515.cjs PATH_TO_REPO` with TypeScript available.

Live acceptance: build; import original AI JSON (if valid); edit each restaurant; search location, open exact map, choose transport, preview route, save independently verified minutes; verify other restaurants and photos remain intact; select and clear restaurant; verify fixed reservations and export/import. Live browser/Maps calls not verified here.

# V5.1 production release gate

## Before deployment
- [ ] Fresh full itinerary backup, current backend scripts, existing production deployment version and previous Git commit recorded.
- [ ] Installer reports success; run `bun run build` successfully with installed dependencies. No environment file or credential committed.
- [ ] Correct production Apps Script project and same /exec URL selected; replace all three supplied full scripts, preserve properties and other files.

## Real production smoke test (no feature expansion)
1. **Family access / administrator security:** open normal Waybook on a non-admin browser; family itinerary, photos and memories load and no AI bubble or history is visible. Log in with the normal administrator login and verify the AI bubble appears without a second Google sign-in. Log out after checking AI; bubble closes/disappears and requires re-authentication. Expiry remains 12 hours.
2. **One AI edit:** on the actual trip, ask for a date other than the current one and verify correct itinerary context. Add or change a harmless activity on the correct day, verify exact map result, inspect the actual saved-plan warning if routing is pending, confirm, click 查看更新後的行程, and ensure only intended data changes. Undo or restore this test change before publishing if not wanted. Check that fixed appointments, event IDs and photo/video links are preserved. Keep the normal manual editor usable.
3. **Draft recovery / publish:** before publishing, verify another family device still shows the previous published version. On the admin browser confirm the desired final plan, resolve pending timings as needed, and use the original 發佈行程及照片 button (choose whether to notify family). Verify a second family device receives the correct itinerary and media. Confirm that the normal PWA update banner/notification works on installed devices. No forced cache clearing that would erase local data.

If any security, incorrect itinerary mutation, photo loss, conflict, build or publish failure occurs, disable production AI and/or roll back using README_INSTALL.md. Do not accept a mock test as live verification.

## Automated verification included
- `node test_backend.cjs` — original mock AI/core regression suite (no paid calls).
- `node test_production_dispatch.cjs` — mocked actual Code.gs dispatcher/12-hour session validation, invalid/expired/family/legacy rejection, no AI receipt caching, existing publish dispatch, logout and production disable switch.
- `node test_frontend_logic.cjs PATH_TO_INSTALLED_REPO` — pure TS utility checks with installed TypeScript. No browser or live API calls.

Existing beta smoke tests previously accepted: conversation memory, genuine web search, follow-up search suppression, full-trip understanding, cross-date edit, dedicated preview, local persistence. Continue to preserve these. New Maps route details are preview-only in production; pending-route handling and cloud conversation sync improvements deferred.

## V5.1.1 production checks

- [ ] Production build and actual admin Maps search.
- [ ] Reorder ordinary activity around intact optional pair; safe cross-day move/copy.
- [ ] Confirm new restaurant and select it; retain original options and existing media.
- [ ] Verify route preview and manually authored route data; preserve fixed reservations.
- [ ] Pending routes do not hide production video gallery.
- [ ] Family view, admin logout and explicit publishing.
- [ ] Phone bell status and actual receipt of new-version push.

## V5.1.2
- Insert blank event, delete it, verify original route. Test undo/redo, restore baseline, location change exclusion, media preservation, publish warning.


## V5.1.3
- Explicit optional first-stop departure anchor (zero stay); recalculate known routes, flag unknown routes and fixed conflicts.
- ADMIN_EMAILS allowlist, per-email sessions and per-account local chat/draft keys; cloud conversation sync stays disabled.
- Stable bell during verification, local push receipt diagnostics and repeated app-update alert request.
- Live browser, multi-admin publishing conflict and notification delivery tests required.

## V5.1.4 export checks
- Ordinary planning export contains the latest guide even without food options.
- AI full export retains itinerary, gallery and memory references; original full backup remains unchanged.
- Import AI full export through ordinary full-import preview; confirm only after inspection.
- Examples stay outside actual itinerary. No secrets or executable logic exported.

## V5.1.5.4 acceptance
- [ ] Day Route shows blue duration above mode icons and brief instructions; Timeline omits duration.
- [ ] Walking links open correct endpoints with walking mode; unresolved locations remain blocked.
- [ ] Optional → Food, Food → Optional and Optional → Optional: preview/cancel filters branches without changing stored routes.
- [ ] Preview two separated meals independently; switching views preserves previews.
- [ ] Calculate current preview vs all pending routes; no changes to published itinerary.
- [ ] Verify actual mobile layout, fixed reservations, photos and export/import.

## V5.1.5.5 operational acceptance
- [ ] Admin survives refresh/phone OS lock before original expiry, following one new login; two accounts remain separate.
- [ ] Family lock, explicit admin logout, server revocation and expiry remove saved credential. Temporary network failure does not extend or erase a still-valid credential.
- [ ] New build re-registers opted-in existing push subscription; no prompt or unsubscribe on routine refresh; explicit opt-out respected. Real device push receipt verified.
- [ ] Spinner is visible during search and routes; disappears on success/failure/timeout; restaurant batch progress and saved vs live counts correct.
- [ ] No-op publish sends no write; itinerary-only edit uploads no photo binary; repeated confirmed image within current session reuses file ID. Two-admin version conflict protection unchanged.
- [ ] Existing V5.1.5.4 branch preview, fixed reservation, media and import/export tests pass.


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


## V5.1.5.10 phone notification sync
- [ ] Open a notification on a family phone: itinerary remains visible, spinner appears only during sync, notification details appear once.
- [ ] Leave open for 30 seconds: no repeating loading cycle.
- [ ] Single-item deep link, multi-item list, dismiss, offline/retry and reopen work.
- [ ] Existing manual reload, normal background updates, save/publish and Undo/Redo still work.
- Local mocked effect tests and syntax check are not substitutes for the live phone test.


## V5.1.5.11 — Administrator handoff and itinerary publishing
- [ ] PC publish, log out, phone login, confirm latest version, edit and publish.
- [ ] Recover genuine old draft by archiving; download recovery backup.
- [ ] Undo/redo, saved routes, phone notification sync.
- [ ] Add/delete photo and register video; publish and verify references.
- [ ] Optional backend: login same account on device B, focus device A and wait for validation; verify A cannot write. Different account unaffected.
