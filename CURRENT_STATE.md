# CURRENT_STATE

Updated: 2026-12-15

## Current production
- Production container: `863bb1d6b00d`
- Production image: `vmbu1c10l0mqndg655iqc9av:62655e528d81c73d6e6e254c6e335fee90738148`
- Production code behavior includes the Dec 15 Worldbook/cache placement hotfix through commit `62655e528d81c73d6e6e254c6e335fee90738148`.
- The memory self-copy fix on `fix/memory-self-copy-dedupe-2026-12-15` has been hot-patched into the current production container and the same source is committed to GitHub. The Docker image itself is still tagged from `62655e...`, so a future Coolify rebuild must be pointed at the new branch/commit to make the deployment durable.

## Active development branch
- Branch: `fix/memory-self-copy-dedupe-2026-12-15`
- Latest tested functional code before this state update: `b2a29b363424ba80075c029d7953c5574af4cf11`
- Base branch: `hotfix/client-context-diagnostic-2026-12-15`

## Confirmed memory root cause
1. Request entry built `original_messages` from all non-system client messages before DB-history dedupe / transient-context isolation.
2. Kelivo `BOTTOM_OF_CHAT + ASSISTANT` Worldbook therefore entered `original_messages`.
3. `process_memories_background()` used the tail of `context_messages` as memory-extraction source. With `MEMORY_EXTRACT_INTERVAL=1`, it could feed `Worldbook assistant + current user + current assistant` to the extractor.
4. Even without Worldbook, the old tail window reprocessed the previous assistant on the next turn.
5. Automatic extraction only supplied the most recent 80 memories to the extraction model for semantic dedupe. The database-level `check_duplicate_memory()` existed but was not used before `save_memory()`.
6. Extraction/consolidation prompts allowed assistant self-reflection such as “我意识到 / 我提醒自己” to become durable memory.

## Implemented fix
- Memory extraction now re-reads already-persisted real conversation rows and only takes real `user/assistant` dialogue.
- Client Worldbook / transient injected context is no longer a memory source.
- For interval=1 the extractor receives the current persisted user + current assistant, not the previous assistant.
- Automatic writes use a conservative database duplicate guard.
- Exact duplicates, candidate-subset containment, and very-high keyword similarity are skipped.
- `containment_update` is preserved so genuinely richer information is not dropped.
- Extraction prompt excludes assistant self-reflection / reply strategy / AI-only inference.
- Consolidation prompt no longer canonizes assistant self-reflection or unconfirmed interpretation.
- Read-only audit tool: `scripts/memory_dedupe_audit.py`.

## Tests
Successful route: mount fresh branch checkout into the existing production image and run tests in a disposable container.

Latest successful command covered:
- `tests.test_memory_extraction_isolation`
- `tests.test_memory_extractor_config`
- `tests.test_consolidation_archiving`
- `tests.test_request_context_diagnostic`
- `tests.test_multimodal_messages`
- `tests.test_tool_chain`

Result: `Ran 38 tests ... OK`.

Do not install missing dependencies on the SentinelX host Python; reuse the production Docker image for test parity.

## Production memory cleanup already applied
Backup before cleanup:
- `/home/ubuntu/backups/rora-memories-before-dedupe-20261215-201740.json`
- Records: 2768
- SHA256: `42d30ac966fddc39fef7909ca87bc9bfd88a241d35b7beb73db0a6fa5a9e20d7`
- Permissions: 0600

Reversible cleanup batch 1:
- 21 active Layer-1 fragments were already referenced by `merged_from` of an active Layer-2+ canonical memory.
- IDs: `455,1703,1704,1705,1706,1707,1708,1709,1710,1711,1712,1713,1714,1715,1716,1717,1718,1719,1843,1950,2123`
- Action: `is_active=false` only; no physical deletion.
- Active count: 875 -> 854.
- Preconditions were checked transactionally before update.

## Pending cleanup
- Do NOT bulk-delete historical memories.
- Continue in reversible stages:
  1. deterministic structural inconsistencies (merged fragment still active);
  2. obvious regenerated Worldbook/recall copies;
  3. assistant self-reflection / reply-strategy fragments;
  4. semantic duplicates requiring canonical selection;
  5. transient state that belongs in recent summary rather than durable memory.
- Ambiguous records should remain active until reviewed/merged.
- Current examples needing review: 2760, 2761, 2762, 2764, 2767.

## Summary/checkpoint protection
Do not modify the current production summary checkpoint as part of memory cleanup:
- summary_hash: `e5e006ba4e9b63d9b2f370133e5ee4c59f25f560ae78c26f8151561c44c2ae67`
- summary_chars: 42302
- a_start_round: 2903
- summary_checkpoint_user_id: 8769

## Worldbook/cache behavior that must not regress
- Client DB-history duplicates are removed.
- Kelivo transient Worldbook messages are preserved.
- Worldbook stays outside A/B round counting, summary rotation and cache hashes.
- Final order: stable cached history -> Worldbook/client transient context -> dynamic recall/time/current user.
- Active tool chain remains Worldbook -> assistant(tool_calls) -> tool.
- Multimodal current user content remains intact.


## 2026-12-15 recent-memory cleanup update
- Production hot-patch files: `main.py`, `memory_extractor.py`, `database.py`.
- Pre-hotpatch file backup: `/home/ubuntu/backups/20261215-memory-self-copy-hotpatch-before/`.
- Container restarted successfully; Uvicorn startup, DB pool and pgvector startup all confirmed in logs.
- Second full memory backup before recent consolidation:
  `/home/ubuntu/backups/rora-memories-before-recent-consolidation-20261215-202649.json`
  - rows: 2777
  - SHA256: `abf8b65443d2e23528b13b6f50a22bec645d738a36e67817de9a272006bc0a64`
- 2026-12-15 canary consolidation:
  - 35 Layer-1 fragments -> 9 Layer-2 events
  - 34 fragments archived by the consolidator
  - fragment 2744 (pure assistant reply-strategy reflection) archived manually
  - event contents 2773, 2775, 2777 were manually neutralized to remove assistant self-interpretation
- Recent consolidation 2026-12-07,08,09,10,11,12,14:
  - 108 Layer-1 fragments processed
  - 107 archived
  - 50 Layer-2 events created
  - one fragment remains active: ID 2610
- Current memory counts after cleanup:
  - total rows: 2827
  - active: 771
  - active Layer 1: 581
  - active Layer 2: 190
  - inactive: 2056
- A quality scan of the new Layer-2 events found no true assistant-self-reflection residue; the only string hit for “我必须” was part of Sasa's event wording, not an AI strategy statement.
- Do not force-convert ID 2610 through unsafe/manual workarounds; it remains intact and active.


## CORRECTION 2026-12-15 20:49+08 — consolidation cleanup rolled back
The earlier assumption that an active Layer-1 ID appearing in an active Layer-2 `merged_from` proves its semantic content was safely preserved is NOT valid for this project's historical data.

Historical known issues, confirmed by project owner and now treated as migration requirements:
1. old consolidation runs could archive many fragments while generated events failed to preserve most source content;
2. high-importance fragments could become low-importance events;
3. later same-topic fragments could not be safely re-merged with already-created events;
4. Pawwake newer consolidation work had not yet been ported into this Rora branch.

Because of that, all data mutations from today's experimental historical cleanup were rolled back:
- deleted experimental Layer-2 events IDs 2769..2827 (59 rows);
- reactivated every source fragment archived by those events;
- reactivated the earlier 21 fragments that had been deactivated merely because their IDs appeared in `merged_from`;
- reactivated fragment 2744.

Post-rollback DB state:
- total: 2768
- active: 875
- active Layer 1: 744
- active Layer 2: 131

Do NOT resume historical consolidation with the current legacy Rora consolidation path.
Before any future consolidation, port/reconcile Pawwake's current safe organizer behavior, including complete source coverage validation, truncation detection, split/retry, preview-before-confirm, and re-organization of existing events. Also add an explicit importance-preservation rule for this project because upstream Pawwake still accepts model-proposed event importance.


## 2026-12-15 safe organizer migration
- Pawwake current preview-first organization behavior has been behaviorally ported into Rora.
- New module: `memory_consolidator.py`.
- Legacy direct-write `consolidate_memories_for_date_range()` was removed from `main.py`; no route calls it anymore.
- `POST /api/memories/consolidate` now generates editable drafts only and does not mutate memory state.
- Draft validation requires every source ID to be covered exactly once. Missing, repeated, or out-of-batch IDs fail the batch.
- Oversized, truncated, or coverage-invalid batches are recursively split and retried.
- `POST /api/memories/merge` is the explicit confirm path. It rechecks that all sources still exist and are active before merging.
- Existing Layer-2 events are eligible organization sources so later fragments can extend/reorganize an older event.
- Rora-specific importance floor: final merged importance is `max(model suggestion, highest source importance)`.
- Merge creation and source archival are in one DB transaction.
- Core-source drafts require separate explicit confirmation; bulk-confirm skips them.
- Dashboard now supports selected-memory or date-range preview, inline draft editing, skip, individual confirm, and bulk confirm.
- Long-term extraction remains Rora-specific: only persisted real conversation user/assistant rows can generate new memory. Worldbook, summary, recalled memory, client history duplicates, and transient client context cannot be extraction evidence.
- One-time cleanup of the existing 2768-row inventory is a separate offline governance task. It must not be confused with the normal future write path.
- Recent active-count decreases were traced to real HTTP `DELETE /api/memories/<id>?soft=true` calls from the Dashboard/API side, not automatic consolidation. Do not auto-restore those records without user intent.
- Latest regression suite after safe-organizer migration: 39 tests, OK.
- Production current container was hot-patched with the new organizer/UI. Docker image metadata is still the older `62655e...` image, so a future Coolify new-container rebuild still requires switching source to this branch/commit.


## 2026-12-15 legacy-memory audit status
- One-time legacy cleanup is separate from the normal future memory pipeline.
- Read-only audit script: `scripts/legacy_memory_event_audit.py`.
- The script never mutates DB; it re-evaluates active legacy Layer-2 events against their original `merged_from` rows.
- Current active Layer-2 audit:
  - 131 active Layer-2 events
  - 129 have event importance lower than at least one source importance
  - 0 are missing physical source rows
  - 89 have low keyword-coverage signals and require semantic review/rebuild consideration
  - 5 currently have active source rows as well
- Live safe-preview canary for event 2368 + active source 1719 confirmed:
  - old Layer-2 can re-enter organization
  - preview does not mutate source state
  - final importance floor restores 8 instead of old event importance 4
- Preview of active-source groups 2365/2366/2367/2368 produced coherent replacement drafts with importance floors 8/9/9/9.
- Group 556 + source 455 was split into two drafts, showing that the new organizer can refuse an over-broad legacy grouping.
- High-risk legacy samples re-previewed from original sources only:
  - 208 “其他零碎记录” -> 7 separate drafts; legacy event was over-broad
  - 224 “心理特质与安全感” -> 4 separate factual drafts
  - 589 “情绪波动与生活琐事” -> 6 coherent groups
  - 588 “情感需求与真实互动” -> 9 separate preferences/agreements
  - 225 “无人星球世界观” -> 1 coherent draft; mostly a REWEIGHT_ONLY case (old 4, source max 9)
- Audit smoke sample (first 10 legacy events) after single-source handling:
  - REWEIGHT_ONLY: 8
  - REBUILD: 1
  - REVIEW: 1
- Do not bulk-run or mutate all 131 legacy events without reviewing cost/quality. The audit invokes the configured memory model for multi-source events.
- Dashboard soft-deletes observed during the session are explicit HTTP `DELETE /api/memories/<id>?soft=true` calls, not automatic organizer activity. Do not auto-restore them.
