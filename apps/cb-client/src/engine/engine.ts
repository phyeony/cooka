import { computeStateHash, mulberry32, seedFromString } from './determinism';
import {
  BattleContext,
  BattleStep,
  CommitRecord,
  EngineDelta,
  Id,
  MatchMeta,
  MatchState,
  Phase,
  Player,
} from './types';
import { EngineAction, nextBattleStep, nextPhase, validateAction } from './actions';
import { redDeck as RED_PRESET, greenDeck as GREEN_PRESET, DeckCard } from '../../data/ko/deck';
import type { Card, Color } from './types';
import { idToCards } from '../../data/ko/cards';

export interface EngineOptions {
  hostId: Id;
  rngSeed: string;
  players: [Omit<Player, 'flags'>, Omit<Player, 'flags'>];
  firstPlayerSeat?: 0 | 1;
}

export interface EngineApi {
  getState(): MatchState;
  applyAction(action: EngineAction, actorId: Id): { ok: true; commit: CommitRecord<EngineAction>; delta: EngineDelta } | { ok: false; reason: string };
}

function initPlayer(p: Omit<Player, 'flags'>): Player {
  return { ...p, flags: { mulliganUsed: false } };
}

function emptyBattle(): BattleContext {
  return { step: 'NONE' };
}

export function createEngine(opts: EngineOptions): EngineApi {
  const rng = mulberry32(seedFromString(opts.rngSeed));

  const meta: MatchMeta = {
    matchId: cryptoRandomId(),
    createdAt: Date.now(),
    ruleVersion: '1.3',
    hostId: opts.hostId,
    rngSeed: opts.rngSeed,
  };

  let state: MatchState = {
    meta,
    players: [initPlayer(opts.players[0]), initPlayer(opts.players[1])],
    phase: 'PRE_GAME',
    battle: emptyBattle(),
    turn: {
      turnNumber: 1,
      turnPlayer: opts.firstPlayerSeat ?? 0,
      firstTurnFlags: { drew: false, battled: false },
    },
    effectQueue: [],
    stackHash: '',
    lastCommitId: 0,
    constraints: {
      noDrawThisTurn: true, // first player no draw on first turn
      noBattleThisTurn: true, // first player no battle on first turn
    },
  };
  state.stackHash = computeStateHash(publicHashView(state));

  function getState() {
    return state;
  }

  function applyAction(action: EngineAction, actorId: Id) {
    const validation = validateAction(state, action);
    if (!validation.ok) return { ok: false as const, reason: `${validation.reason}${validation.ruleRef ? ` [${validation.ruleRef}]` : ''}` };

    // collect rng values used by this commit
    const rngUsed: number[] = [];
    const useRng = (count = 1) => {
      const arr: number[] = [];
      for (let i = 0; i < count; i++) {
        const v = rng();
        arr.push(v);
        rngUsed.push(v);
      }
      return arr;
    };

    // Reduce state
    state = reduce(state, action, useRng);

    // Update hashes and commit counter
    const newHash = computeStateHash(publicHashView(state));
    const commit: CommitRecord<EngineAction> = {
      commitId: state.lastCommitId,
      actorId,
      actionType: action.type,
      payload: action,
      rng: rngUsed,
      ts: Date.now(),
      stateHash: newHash,
    };

    const delta: EngineDelta = {
      phase: state.phase,
      battle: state.battle,
      turn: state.turn,
      stateHash: newHash,
      lastCommitId: state.lastCommitId,
    };

    return { ok: true as const, commit, delta };
  }

  return { getState, applyAction };
}

function reduce(state: MatchState, action: EngineAction, useRng: (count?: number) => number[]): MatchState {
  let s = { ...state } as MatchState;
  switch (action.type) {
    case 'START_MATCH': {
      s.phase = 'MULLIGAN';
      s.lastCommitId += 1;
      break;
    }
    case 'INIT_DECKS': {
      // Build and shuffle decks, then draw 6 to hand for each player
      (['0', '1'] as const).forEach((idxStr) => {
        const idx = Number(idxStr) as 0 | 1;
        const preset = action.presets[idx];
        const list = preset === 'RED' ? RED_PRESET : GREEN_PRESET;
        const built: Card[] = buildDeckFromPreset(list);
        // Deterministically shuffle using engine RNG
        shuffleInPlace(built, useRng);
        // assign to player's deck and draw 6
        const p = { ...s.players[idx] };
        p.deck = { ...p.deck, cards: built };
        const drawCount = Math.min(6, p.deck.cards.length);
        const drawn = p.deck.cards.splice(0, drawCount);
        p.hand = { ...p.hand, cards: [...p.hand.cards, ...drawn] };
        s.players = (idx === 0 ? [p, s.players[1]] : [s.players[0], p]) as [Player, Player];
      });
      s.lastCommitId += 1;
      break;
    }
    case 'SET_FIRST_PLAYER': {
      s.turn = { ...s.turn, turnPlayer: action.seat };
      s.lastCommitId += 1;
      break;
    }
    case 'MULLIGAN_DECISION': {
      // For MVP, just mark flag; deck/hand redraw logic will be implemented later
      const p = { ...s.players[action.player] };
      p.flags = { ...p.flags, mulliganUsed: p.flags.mulliganUsed || action.count > 0 };
      s.players = (action.player === 0 ? [p, s.players[1]] : [s.players[0], p]) as [Player, Player];
      s.lastCommitId += 1;
      break;
    }
    case 'NEXT_PHASE': {
      // If we are in MAIN and battle started, phase would be BATTLE by START_BATTLE
      const next = nextPhase(s.phase);
      s.phase = next;
      if (next === 'ACTIVE') {
        // New turn starts
        const nextTurnPlayer = (s.turn.turnPlayer === 0 ? 1 : 0) as 0 | 1;
        s.turn = {
          turnNumber: s.turn.turnNumber + 1,
          turnPlayer: nextTurnPlayer,
          firstTurnFlags: { drew: false, battled: false },
        };
        s.constraints.noDrawThisTurn = false; // Only first player's first turn has no draw
        s.constraints.noBattleThisTurn = false; // Only first player's first turn has no battle
      }
      s.lastCommitId += 1;
      break;
    }
    case 'START_BATTLE': {
      s.phase = 'BATTLE';
      s.battle = { step: 'ATTACK_DECLARE' };
      s.lastCommitId += 1;
      break;
    }
    case 'BATTLE_PROCEED': {
      const next = nextBattleStep(s.battle.step);
      s.battle = { ...s.battle, step: next };
      if (next === 'BATTLE_END') {
        // After battle resolves, return to END (for MVP)
        s.phase = 'END';
      }
      if (next === 'NONE') {
        // Completed a battle
        s.phase = 'END';
      }
      s.lastCommitId += 1;
      break;
    }
    case 'END_TURN': {
      s.phase = 'ACTIVE';
      const nextTurnPlayer = (s.turn.turnPlayer === 0 ? 1 : 0) as 0 | 1;
      s.turn = {
        turnNumber: s.turn.turnNumber + 1,
        turnPlayer: nextTurnPlayer,
        firstTurnFlags: { drew: false, battled: false },
      };
      s.lastCommitId += 1;
      break;
    }
    case 'SESSION_READY': {
      s.lastCommitId += 1;
      break;
    }
  }
  // recompute hash after any change
  s.stackHash = computeStateHash(publicHashView(s));
  return s;
}

function publicHashView(state: MatchState) {
  // Exclude hidden card identities from hash to allow parity checks
  // while keeping hidden info private. For MVP, we strip card arrays
  // from hidden zones to their counts only.
  const redactZone = (z: { hidden: boolean; cards: unknown[] }) =>
    z.hidden ? { hidden: true, count: z.cards.length } : z;
  const mapPlayer = (p: Player) => ({
    id: p.id,
    seat: p.seat,
    name: p.name,
    deck: redactZone(p.deck),
    hand: redactZone(p.hand),
    trash: p.trash,
    battleArea: p.battleArea,
    supportArea: p.supportArea,
    stageArea: p.stageArea,
    breakArea: p.breakArea,
    extraDeck: redactZone(p.extraDeck),
    flags: p.flags,
  });
  return {
    meta: state.meta,
    players: [mapPlayer(state.players[0]), mapPlayer(state.players[1])],
    phase: state.phase,
    battle: state.battle,
    turn: state.turn,
    effectQueue: state.effectQueue.length, // only length for hash stability
    constraints: state.constraints,
    lastCommitId: state.lastCommitId,
  };
}

function cryptoRandomId(): Id {
  // Not cryptographically strong across browsers; fine for MVP ids
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// Helpers
function buildDeckFromPreset(preset: Record<string, DeckCard>): Card[] {
  const cards: Card[] = [];
  const entries = Object.entries(preset);
  

  for (const [id, info] of entries) {
    const qty = Math.max(0, Math.floor(info.quantity || 0));
    for (let i = 0; i < qty; i++) {
      const cardData = idToCards[id];
      cards.push({
        // ...cardData,
        id: `${id}#${i + 1}`,
        number: id,
        color: cardData?.color ?? 'COLORLESS',
      } as Card);
    }
  }
  return cards;
}


function shuffleInPlace<T>(arr: T[], useRng: (count?: number) => number[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const [r] = useRng(1);
    const j = Math.floor(r * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
