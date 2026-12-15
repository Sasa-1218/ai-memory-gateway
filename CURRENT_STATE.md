# CURRENT_STATE

Updated: 2026-12-15

## Current production
- Production container: `863bb1d6b00d`
- Production image: `vmbu1c10l0mqndg655iqc9av:62655e528d81c73d6e6e254c6e335fee90738148`
- Production code behavior includes the Dec 15 Worldbook/cache placement hotfix through commit `62655e528d81c73d6e6e254c6e335fee90738148`.
- The memory self-copy fix on `fix/memory-self-copy-dedupe-2026-12-15` is tested but NOT deployed yet.

## Active development branch
- Branch: `fix/memory-self-copy-dedupe-2026-12-15`
- Functional implementation head before state-document commits: `ef2c334231026bf8528ff0b6eb747c411efb0b62`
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
