# Cookie Run: Braverse Online P2P MVP — PRD

Reference: 종합 룰 Ver.1.3 in [docs/rules/ko.md](../rules/ko.md)

1. Objective
- Port the offline TCG to an online, browser-based MVP using P2P networking with a host-authoritative model.
- Persist authoritative game state on the host client via IndexedDB only (no server DB).
- Reuse the current signaling setup “as-is” to establish P2P sessions.

2. Scope (MVP)
- 1v1 match flow implementing the full ruleset core loop:
  - Deck/hand setup, mulligan, first player choice
  - Full turn sequence: Active, Draw, Support, Main (play, effects, battle), End
  - Battle flow: Attack, Trap step, Damage step, End step
  - Effects: Auto, Activated, Continuous, Replacement; Keyword effects (블로커, FLIP, 기동, 등장 시, 자신의 턴, 턴 1회)
  - Zone management: Deck, Hand, Trash, Battle Area, Support Area, Stage Area, Break Area, Extra Deck
  - Win/lose conditions and refresh handling
- P2P host-authoritative engine (deterministic), step-locked action messages.
- Host persistence using IndexedDB snapshots + append-only action log.
- Basic reconnection and resync.

Out of scope (MVP): Spectators, matchmaking/ranking, accounts, cosmetics, analytics, server-side persistence, mobile packaging, multi-language UI.

3. Users and Roles
- Host: Creates match, authoritative state, persists to IndexedDB, broadcasts state deltas.
- Guest: Joins via code/link, submits actions, holds local mirror state.
- Both players: Interact with hidden and public zones per rules.

4. Game Model (derived from rulebook)
- Core entities
  - Card: id, name, number, type {쿠키|아이템|트랩|스테이지}, color(s) {레드|옐로|그린|블루|퍼플|퓨어}, cost, HP, LV, text (effects incl. [FLIP]), rarity/meta.
  - Player: id, deck (ordered, hidden), hand (hidden), trash (public), battle area (public, HP stack hidden except flips), support area (public), stage area (public), break area (public), extra deck (hidden), flags (turn, mulligan used, etc.).
  - Match: players[2], phases/steps, stack/queue for effects, timers, logs, rng seed, rule version.
- Zones and visibility
  - Public zones: battle, support, stage, break, trash (their order is manipulable where rules allow).
  - Hidden zones: deck, hand, extra deck; HP cards are hidden information even when stacked on public cards until revealed.
- Turn structure (6-1~6-6)
  - Enforce exact order and “cannot during first turn” constraints (e.g., no battle on first player’s first turn).
- Battle (7-1)
  - Attack, Trap step (one choice), Damage step (HP reveal, optional FLIP), End step (re-entry if slots freed).
- Effects (8-1)
  - Priority: Continuous first (TP then NTP), then Auto (TP then NTP order chosen by controller), then others.
  - Replacement (“대신해서”): one-time substitution; precedence: source card > TP’s effects > NTP’s effects.
  - Costs and conditions (8-2): reject if cost/condition not satisfied.
- Win/Loss (1-2, 9-2), Refresh (1-3-9, 9-3), Extra deck handling (9-4), Control edge cases (9-5).

5. Networking (P2P over existing signaling)
- Transport: WebRTC DataChannel (reliable/ordered) or your existing P2P layer.
- Authority: Host authoritative; guest actions proposed -> host validates -> commits -> broadcasts delta.
- Message types (JSON)
  - session: hello, join, ready, seat, rng-seed, resume
  - action: propose, accept, reject, commit-id
  - state: snapshot (full), delta (reducible op)
  - control: ping, pong, pause, resume, error
- Determinism
  - Single RNG seed per match from host; host produces rng outputs and includes in commits (guest can verify).
  - All rules resolved on host. Guest maintains predictive UI but must reconcile on commit.
- Ordering and conflict
  - Monotonic commit-id, per-commit hash of canonical state to detect divergence.
- Reconnection
  - Guest reconnect requests latest snapshot + tail log since last commit-id.
  - Host responds with snapshot + actions diff.

6. Persistence (Host-only IndexedDB)
- Database: braverse-mvp v1
  - stores: matches (key: matchId)
    - meta: matchId, createdAt, ruleVersion, hostId, rngSeed, options
    - players: [{id, name, deckHash, seat}]
    - lastCommitId
  - snapshots (key: [matchId, commitId]) -> compressed state blob (structural clone)
  - actions (key: [matchId, commitId]) -> {commitId, actorId, actionType, payload, rng, ts, stateHash}
  - checkpoints (key: matchId) -> latest compacted commitId
- Operations
  - Append-only actions; periodic snapshotting (e.g., every N commits or on phase boundaries).
  - Vacuum: prune old actions pre-checkpoint; keep last K for reconnection.
- Privacy
  - Persist only host-authoritative state; guests do not persist match state.

7. Engine and Rules Enforcement
- Engine runs in host (web worker preferred for UI responsiveness).
- Action validation
  - Zone legality, costs, timing windows, selection constraints (including “N장까지” allowing 0..N choice), hidden info safeguards.
  - “금지 효과 우선” rule always enforced.
- Resolution order
  - Continuous effects first (TP then NTP), then auto effect queues (TP then NTP, controller-ordered).
  - Turn player advantage on simultaneous triggers as specified.
- Hidden info and choice prompts
  - Selection UIs must not leak hidden card identity unless rules require reveal/FLIP.
- HP handling
  - HP stacked from top of deck; reveal order preserved; [FLIP] optional to fire when revealed (2-8, 7-1-3-1-1).

8. UX Flows
- Create match (Host)
  - Choose seat, paste/import deck, compute deck hash, set rng seed, share join code.
- Join match (Guest)
  - Enter code, present deck hash, ready-up.
- Pre-game
  - Mulligan per rule (5-2-1-5), enforce re-draw and opponent draw-up-to-1 on repeated mulligans.
- In-game
  - Phase tracker, legal actions enabled only when valid.
  - Prompts: support placement (6-4), activated skills (6-5-3), trap step choice, FLIP prompt, “턴 종료” confirmations.
- End game
  - Display win reason; host can export log.

9. Security and Fair Play (MVP-grade)
- Deck commitment: SHA-256 of ordered deck list shared at ready; reveal can be verified post-match.
- Host-provided RNG outputs included in commits; guest verifies deterministically.
- Minimize guest disclosures: do not send hidden zone contents except as required by effects.
- Basic rate limiting and duplicate action rejection.

10. Non-Functional Requirements
- Latency: Target <200ms perceived action confirmation under typical WebRTC.
- Reconnect: Guest can resume within 60s with state parity.
- Persistence: No data loss on host reload; autosave at every commit.
- Compatibility: Modern Chromium/Firefox/Safari; Desktop first.
- Accessibility: Keyboard navigation for common actions.

11. Acceptance Criteria (MVP)
- Session
  - Host can create and share join code; guest joins and both reach “ready”.
  - Reconnect restores guest to latest committed state within 3s after signaling established.
- Rules
  - Full turn cycle enforced; first-player “no draw/battle” constraints respected.
  - Battle flow executes correctly incl. Trap step and FLIP prompts; HP reveal order correct.
  - Win/lose triggers (LV sum≥10, no cookie and no playable cookie, refresh-without-cookie) end the game per 9-2.
  - Refresh correctly moves LV≥1 cookie from trash to break area and reshuffles remainder.
  - Extra deck and awakening handling per 9-4.
- Effects
  - “자동/기동/영속/치환” resolutions occur in correct priority and TP/NTP order.
  - “N장까지” selections allow 0..N; enforced max/min selections for other effects.
- Storage
  - IndexedDB contains snapshots and actions; after reload, host resumes exactly at last commit.
  - Vacuum compacts history; no growth beyond configured retention.
- Networking
  - Guest-only mirror cannot mutate authoritative state; divergent local predictions reconcile within one commit.
  - State hash matches between peers after each commit.
- Privacy
  - Hidden zones are never leaked in guest logs/messages.

12. Milestones
- M1: Engine skeleton + data model + action validator + deterministic RNG
- M2: Full turn/phase loop + battle + win/lose + refresh
- M3: P2P messaging + host authority + commit/delta protocol
- M4: IndexedDB persistence (snapshots/logs) + resume/reconnect
- M5: UX prompts for traps, FLIP, choices + basic A11y
- M6: QA, rule conformance tests, performance polish

13. Implementation Notes (Workspace)
- Client app: implement engine + P2P inside [apps/cb-client](../../apps/cb-client/)
- Keep rule references aligned with [docs/rules/ko.md](../rules/ko.md); embed rule ids in engine checks for traceability.
- Prefer Web Worker for engine loop; use structured clone for deltas/snapshots.
- Use BroadcastChannel/tab-aware guards to avoid multi-host conflicts.

14. Open Questions
- Signaling transport specifics (reuse current implementation).
- Deck list format and hashing canonicalization.
- Long-running match