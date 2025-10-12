import { MatchState, ValidationResult, Phase, BattleStep, Id } from './types';

export type EngineAction =
  | { type: 'SESSION_READY'; actorId: Id }
  | { type: 'START_MATCH' }
  | { type: 'SET_FIRST_PLAYER'; seat: 0 | 1 }
  | { type: 'INIT_DECKS'; presets: Record<0 | 1, 'RED' | 'GREEN'> }
  | { type: 'NEXT_PHASE' }
  | { type: 'START_BATTLE' }
  | { type: 'BATTLE_PROCEED' }
  | { type: 'END_TURN' }
  | { type: 'MULLIGAN_DECISION'; player: 0 | 1; count: number };

export function validateAction(state: MatchState, action: EngineAction): ValidationResult {
  switch (action.type) {
    case 'START_MATCH': {
      if (state.phase !== 'PRE_GAME') return { ok: false, reason: 'Not pre-game' };
      return { ok: true };
    }
    case 'SET_FIRST_PLAYER': {
      if (state.phase !== 'PRE_GAME') return { ok: false, reason: 'Not pre-game' };
      return { ok: true };
    }
    case 'NEXT_PHASE': {
      // Basic legality; more granular checks per phase
      return { ok: true };
    }
    case 'INIT_DECKS': {
      // Only allowed before or during mulligan for MVP
      if (state.phase !== 'PRE_GAME' && state.phase !== 'MULLIGAN') {
        return { ok: false, reason: 'Deck init only before or during mulligan' };
      }
      return { ok: true };
    }
    case 'MULLIGAN_DECISION': {
      if (state.phase !== 'MULLIGAN') return { ok: false, reason: 'Not in mulligan', ruleRef: '5-2-1-5' };
      const p = state.players[action.player];
      if (p.flags.mulliganUsed && action.count > 0) {
        return { ok: false, reason: 'Repeated mulligan requires redraw handling', ruleRef: '5-2-1-5' };
      }
      return { ok: true };
    }
    case 'START_BATTLE': {
      if (state.phase !== 'MAIN') return { ok: false, reason: 'Not in main phase', ruleRef: '6-5' };
      if (state.constraints.noBattleThisTurn) return { ok: false, reason: 'Battle not allowed on first turn', ruleRef: '6-1' };
      return { ok: true };
    }
    case 'BATTLE_PROCEED': {
      if (state.phase !== 'BATTLE') return { ok: false, reason: 'Not in battle', ruleRef: '7-1' };
      return { ok: true };
    }
    case 'END_TURN': {
      if (state.phase !== 'END') return { ok: false, reason: 'Not in end phase', ruleRef: '6-6' };
      return { ok: true };
    }
    case 'SESSION_READY': {
      return { ok: true };
    }
    default:
      return { ok: false, reason: 'Unknown action' };
  }
}

export function nextPhase(current: Phase): Phase {
  switch (current) {
    case 'PRE_GAME':
      return 'MULLIGAN';
    case 'MULLIGAN':
      return 'ACTIVE';
    case 'ACTIVE':
      return 'DRAW';
    case 'DRAW':
      return 'SUPPORT';
    case 'SUPPORT':
      return 'MAIN';
    case 'MAIN':
      return 'END'; // If battle starts, phase will be 'BATTLE' until end
    case 'BATTLE':
      return 'END';
    case 'END':
      return 'ACTIVE';
  }
}

export function nextBattleStep(step: BattleStep): BattleStep {
  switch (step) {
    case 'NONE':
      return 'ATTACK_DECLARE';
    case 'ATTACK_DECLARE':
      return 'TRAP_STEP';
    case 'TRAP_STEP':
      return 'DAMAGE_STEP';
    case 'DAMAGE_STEP':
      return 'BATTLE_END';
    case 'BATTLE_END':
      return 'NONE';
  }
}
