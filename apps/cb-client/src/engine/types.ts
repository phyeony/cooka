// Engine core types aligned with docs/prds/mvp.md and docs/rules/ko.md
// Rule references are embedded in comments like [rule:section]

export type Id = string;

export type Color = 'RED' | 'YELLOW' | 'GREEN' | 'BLUE' | 'PURPLE' | 'PURE';

export type CardType = 'COOKIE' | 'ITEM' | 'TRAP' | 'STAGE';

export interface Card {
  id: Id; // unique runtime id (instance)
  number: string; // set/number
  name: string;
  type: CardType;
  color: Color;
  cost?: number;
  hp?: number; // for cookies
  lv?: number; // for cookies
  text?: string; // effect text; parse later
  rarity?: string;
  imageUrl: string;
}

export type ZoneName =
  | 'DECK'
  | 'HAND'
  | 'TRASH'
  | 'BATTLE_AREA'
  | 'SUPPORT_AREA'
  | 'STAGE_AREA'
  | 'BREAK_AREA'
  | 'EXTRA_DECK';

export interface Zone<T = Card> {
  name: ZoneName;
  // Hidden zones (DECK, HAND, EXTRA_DECK) have hidden=true
  hidden: boolean;
  // Cards are ordered arrays unless otherwise stated by rules
  cards: T[];
}

export interface Player {
  id: Id;
  name: string;
  seat: 0 | 1;
  // Zones
  deck: Zone;
  hand: Zone;
  trash: Zone;
  battleArea: Zone;
  supportArea: Zone;
  stageArea: Zone;
  breakArea: Zone;
  extraDeck: Zone;
  flags: {
    mulliganUsed: boolean;
  };
}

export type Phase =
  | 'PRE_GAME' // seats, deck commit, rng seed
  | 'MULLIGAN' // [rule:5-2-1-5]
  | 'ACTIVE' // Turn start ops
  | 'DRAW' // [rule:6-2]
  | 'SUPPORT' // [rule:6-4]
  | 'MAIN' // play/effects/battle declaration [rule:6-5]
  | 'BATTLE' // battle sub-steps [rule:7-1]
  | 'END'; // [rule:6-6]

export type BattleStep =
  | 'NONE'
  | 'ATTACK_DECLARE' // attacker chosen/target implied per rules
  | 'TRAP_STEP' // one choice [rule:7-1-2]
  | 'DAMAGE_STEP' // HP reveal, optional FLIP [rule:7-1-3]
  | 'BATTLE_END';

export interface TurnInfo {
  turnNumber: number; // starts at 1
  turnPlayer: 0 | 1; // index into players
  firstTurnFlags: {
    drew: boolean;
    battled: boolean;
  };
}

export interface MatchMeta {
  matchId: Id;
  createdAt: number;
  ruleVersion: string; // e.g., "1.3"
  hostId: Id;
  rngSeed: string;
}

export interface EffectStackItem {
  sourceCardId: Id;
  controller: 0 | 1;
  kind: 'AUTO' | 'ACTIVATED' | 'CONTINUOUS' | 'REPLACEMENT';
  // Keep payload generic for MVP; will be expanded
  payload?: Record<string, unknown>;
}

export interface BattleContext {
  step: BattleStep;
  attackerCardId?: Id;
  // other transient battle data
}

export interface MatchState {
  meta: MatchMeta;
  players: [Player, Player];
  phase: Phase;
  battle: BattleContext;
  turn: TurnInfo;
  effectQueue: EffectStackItem[]; // resolution order enforced per [rule:8-1]
  stackHash: string; // deterministic state hash for parity checks
  lastCommitId: number;
  // Guards for legality checks
  constraints: {
    // No draw/battle on first player’s first turn per acceptance criteria
    noDrawThisTurn: boolean;
    noBattleThisTurn: boolean;
  };
}

export type SessionMsgType = 'hello' | 'join' | 'ready' | 'seat' | 'rng-seed' | 'resume';
export type ActionMsgType = 'propose' | 'accept' | 'reject' | 'commit-id';
export type StateMsgType = 'snapshot' | 'delta';
export type ControlMsgType = 'ping' | 'pong' | 'pause' | 'resume' | 'error';

export interface CommitRecord<A = unknown> {
  commitId: number;
  actorId: Id;
  actionType: string;
  payload: A;
  rng: number[]; // rng outputs used during this commit
  ts: number;
  stateHash: string; // hash after applying commit
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: string; ruleRef?: string };

export interface EngineDelta {
  // Minimal delta for now; can expand to fine-grained ops later
  phase?: Phase;
  battle?: BattleContext;
  turn?: TurnInfo;
  players?: Partial<Record<0 | 1, Partial<Player>>>;
  stateHash: string;
  lastCommitId: number;
}
