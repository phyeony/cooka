# Engine (MVP)

Deterministic, host-authoritative state machine implementing the phase loop and battle-step scaffold per docs/prds/mvp.md.

API
- createEngine(opts): EngineApi
  - getState(): MatchState
  - applyAction(action, actorId): { ok, commit, delta } | { ok:false, reason }

Notes
- State hash excludes hidden zone card identities; uses counts for parity.
- RNG: Mulberry32 seeded from host-provided seed; rng outputs are included in commits.
- Validation is minimal; extend with rule IDs for traceability.
