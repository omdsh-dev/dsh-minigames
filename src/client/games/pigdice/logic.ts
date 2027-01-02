/**
 * Two-player Pig dice game: on a turn, roll a d6 — a 1 loses the turn's
 * points and passes; any other value adds to the turn total; holding banks
 * the turn total and passes. First to TARGET banked points wins.
 * The AI holds at HOLD_AT (or as soon as it can win, or when the opponent is
 * close to winning and every point matters). Deterministic with an injected rng.
 */

export type Player = 'A' | 'B'
export type RollResult = 'pig' | 'ok' | 'noop'

export const TARGET = 100
/** The AI banks once its turn total reaches this many points. */
export const HOLD_AT = 20

export interface PigState {
  readonly bank: Record<Player, number>
  turn: Player
  /** Points accumulated on the current turn (not yet banked). */
  turnTotal: number
  /** Last die value, null before the first roll of the game. */
  lastRoll: number | null
  /** Number of rolls taken on the current turn (for the HUD). */
  rolls: number
  finished: boolean
  winner: Player | null
}

/** A fresh game; A (the player) starts. */
export function createState(): PigState {
  return { bank: { A: 0, B: 0 }, turn: 'A', turnTotal: 0, lastRoll: null, rolls: 0, finished: false, winner: null }
}

/** Whose turn it is after `player`. */
function other(player: Player): Player {
  return player === 'A' ? 'B' : 'A'
}

/** Pass the turn and reset the per-turn accumulator. */
function pass(state: PigState): void {
  state.turn = other(state.turn)
  state.turnTotal = 0
  state.rolls = 0
}

/** Bank the current player's turn total; wins at TARGET. */
function bank(state: PigState): void {
  state.bank[state.turn] += state.turnTotal
  if (state.bank[state.turn] >= TARGET) {
    state.finished = true
    state.winner = state.turn
  }
  pass(state)
}

/**
 * Roll for the current player. 'noop' when the game is over or it is not the
 * caller's turn (guard against double taps); 'pig' on a 1 (turn lost);
 * 'ok' otherwise with the value added to the turn total.
 */
export function roll(state: PigState, by: Player, rng: () => number = Math.random): RollResult {
  if (state.finished || state.turn !== by) return 'noop'
  const sample = rng()
  // Clamp so an out-of-range rng (0..1 open) still yields a valid die.
  const die = Math.min(6, Math.max(1, Math.floor(sample * 6) + 1))
  state.lastRoll = die
  state.rolls += 1
  if (die === 1) {
    pass(state)
    return 'pig'
  }
  state.turnTotal += die
  return 'ok'
}

/** Hold: bank the turn total and pass. 'noop' when nothing to bank or not allowed. */
export function hold(state: PigState, by: Player): RollResult {
  if (state.finished || state.turn !== by || state.turnTotal === 0) return 'noop'
  bank(state)
  return 'ok'
}

/** The AI's decision for the current turn: keep rolling or hold. */
export function aiWantsRoll(state: PigState): boolean {
  if (state.finished || state.turn !== 'B') return false
  const me = state.bank.B + state.turnTotal
  if (me >= TARGET) return false // holding wins outright
  // If the opponent is one good turn from winning, push a little harder
  // for the win instead of settling for a partial bank.
  const opponentThreat = state.bank.A >= TARGET - HOLD_AT
  const threshold = opponentThreat ? TARGET - state.bank.B : HOLD_AT
  return state.turnTotal < threshold
}

/** Margin by which the winner won (0 before the end). */
export function winningMargin(state: PigState): number {
  if (state.winner === null) return 0
  return state.bank[state.winner] - state.bank[other(state.winner)]
}
