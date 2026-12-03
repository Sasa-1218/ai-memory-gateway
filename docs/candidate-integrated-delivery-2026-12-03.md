# Candidate integrated delivery checklist — 2026-12-03

Target branch: `candidate/summary-aru-2026-12-02`

This checklist distinguishes **code implemented**, **default runtime state**, and **post-deploy/live-data action**. A code commit is not a production deployment.

## 1. Client System / Worldbook / Aru components

- [x] Client base system prompt has an independent switch: `CLIENT_BASE_SYSTEM_PASSTHROUGH`.
- [x] World lore has an independent switch: `CLIENT_WORLDBOOK_PASSTHROUGH`.
- [x] Aru native component instructions have an independent switch: `CLIENT_ARU_COMPONENTS_PASSTHROUGH`.
- [x] Diagnostic capture is independent from all three.
- [x] Captured payload is segmented into base/world-lore/component character counts.
- [x] Old coarse `CLIENT_SYSTEM_PASSTHROUGH` remains only as a compatibility default.
- Default: client base OFF (unless legacy switch enabled), world lore ON, Aru components OFF.

## 2. Final outbound transparency / Aru vs Kelivo comparison

- [x] `/api/outbound-diagnostic` captures the last 12 final provider-bound request layouts.
- [x] Captures message order, role, character count, safe head text, multimodal shape, tool flags.
- [x] Captures model / temperature / top_p / max tokens / penalties / reasoning / seed / stream.
- [x] Captures User-Agent and optional X-Client-Name.
- [x] Captures summary / A / B / continuity / memory / experience / IO sizes.
- [x] Captures actual memory candidate IDs, post-dedup IDs, final selected IDs and pinned IDs.
- [x] Dashboard viewer added.
- No image/base64 content is stored in the diagnostic.

## 3. Pawwake 4.2 selective integration

- [x] Pinned memories; explicit user pin only; bounded stable injection.
- [x] Proper-noun literal alias dictionary.
- [x] Optional paid memory reranker; fail-open on technical failure; default OFF.
- [x] Conservative verified-source-aware dedup; default OFF.
- [x] Shared memory + approved experience recall budget.
- [x] Experience recall compacted to at most one approved, AI-visible card.
- [x] Verified source-message attachment and validation.
- [x] Memory lineage/provenance read path; no guessed historical source IDs.
- [x] Conversation recycle bin snapshots messages + cache state before delete.
- [x] Restore and explicit permanent purge paths.
- [x] Read-only key-gated MCP; default OFF.
- [x] Dashboard controls for pins, lineage, recall options, MCP and recycle bin.
- [x] PostgreSQL regression coverage for source validation, recycle and pinned memories.
- [x] Focused candidate integration smoke workflow.
- Deliberately not copied: Pawwake's dependency-version bump. Current candidate regression is green on the existing pinned dependencies, so dependency churn is not introduced without a need.

## 4. Experience cards

- [x] Generation, review, visibility and replacement workflow retained.
- [x] Auto-generation runtime switch + silence / poll / batch controls.
- [x] Chat recall independent switch; default OFF.
- [x] Page-size selector 12 / 24 / 48 / 96.
- [x] Status/search/filter/bulk review retained.
- [x] Recall shares a bounded budget with ordinary memories.

## 5. IO / life perception / public entry switches

Independent switches:
- [x] Chat API.
- [x] Bark / proactive push trigger.
- [x] Legacy health push.
- [x] Legacy status push.
- [x] IO ingest.
- [x] IO chat injection.
- [x] Shadow Mind rules.
- [x] Read-only MCP.

IO controls:
- [x] Minimum ingest interval.
- [x] Minimum user-round interval before IO may enter chat.
- [x] Maximum IO chat characters.
- [x] User's current explicit statement is declared higher priority than sensor state.
- [x] Supports recent time, location, weather, motion, steps, sleep, workout, vitals, battery/media.
- [x] Added calendar, app-usage/screen-time and menstrual-cycle event formatting.
- External providers/mobile devices must actually send those event types; the gateway does not manufacture calendar/health data.

## 6. Continuity memory

### Calendar diary
- [x] Independent `diary_entries` table.
- [x] Date ranges and cross-day entries.
- [x] Manual create/edit.
- [x] Version history and restore.
- [x] Single-entry AI regeneration only when verified source message IDs exist.
- [x] Explicit-date-only import from current active summary.
- [x] Import preview before write.
- [x] Idempotent source hash.
- [x] Never invent source message IDs.
- [x] Optional post-summary sync; default OFF and never rewrites the summary.

### Ongoing topic cards
- [x] Stable topic ID, background, current state, progress, pending questions, next steps, source links and status.
- [x] Active / sleeping / completed / archived lifecycle.
- [x] Version history and restore.
- [x] Manual editing API/UI.
- [x] Optional incremental AI organizer.

### Unified todos
- [x] Pending / completed / cancelled / changed / needs-confirmation lifecycle.
- [x] Topic linkage and source links.
- [x] Version history and restore.
- [x] Manual API/UI.
- [x] Optional incremental AI organizer.

### Incremental organizer
- [x] Default OFF.
- [x] Only reads messages after its saved checkpoint.
- [x] Runs only after configured silence.
- [x] Model-proposed updates must cite message IDs from the current batch.
- [x] Existing IDs must actually exist; otherwise update is skipped.
- [x] Checkpoint advances only after successful saves.
- [x] Token usage is logged separately.
- [x] Manual “run once” endpoint/button.

### AI resident continuity context
- [x] Independent master switch; default OFF.
- [x] Recent diary days independently configurable.
- [x] Topic/todo inclusion independently configurable.
- [x] Independent character budget.
- [x] Current user wording explicitly outranks continuity context.

## 7. Long-term documents

- [x] Versioned document store for documents / letters / settings / old chat archives.
- [x] Manual create/update/list/read APIs and Dashboard UI.
- [x] Version restore.
- [x] Not injected into every chat.
- [x] Read on demand through read-only MCP.

## 8. Read-only MCP tools

- [x] `search_memories`
- [x] `memory_lineage`
- [x] `search_original_messages`
- [x] `read_diary`
- [x] `list_topic_cards`
- [x] `read_topic_card`
- [x] `read_experience`
- [x] `read_summary_source`
- [x] `read_document`
- [x] No write/delete/forget MCP tool is exposed.

## 9. Summary recovery

Code/UI already present:
- [x] Safe boundary candidate finder.
- [x] Explicit boundary confirmation.
- [x] One-time repair preview.
- [x] Snapshot before execution.
- [x] Background repair job.
- [x] Rollback.
- [x] Normal summary rotation pauses while repair is active.

Live state:
- [ ] Production active summary still requires a **post-deploy, real-DB boundary confirmation and repair execution**.
- This is intentionally not guessed or executed from GitHub code changes.
- Existing active summary should not be rewritten until the verified boundary is confirmed.

## 10. Deployment / acceptance gates

Before claiming production completion:
1. Latest candidate head must have green full regression.
2. Candidate smoke workflow must be green.
3. Back up the production PostgreSQL database and note current deployed commit.
4. Deploy `candidate/summary-aru-2026-12-02`.
5. Verify Dashboard loads and migrations finish.
6. Verify World lore ON + client base system OFF using outbound diagnostic.
7. Send one neutral comparable message from Aru and Kelivo and compare final outbound layouts/params; no replay of the kitchen argument is required.
8. Only then perform summary boundary confirmation/repair.
9. Keep rerank, continuity auto-organizer, IO-chat injection, MCP and other new-cost/new-context features OFF until deliberately enabled.
