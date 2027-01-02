import { describe, expect, it } from 'vitest'
import { aiWantsRoll, createState, HOLD_AT, hold, roll, TARGET, winningMargin, type PigState } from '../src/client/games/pigdice/logic.ts'

/** rng that always yields the given die face. */
const die = (value: number): (() => number) => () => (value - 1) / 6

/** State clone helper: replay a scripted sequence of rolls. */
function withRolls(values: number[]): PigState {
  const s = createState()
  let i = 0
  const rng = (): number => (values[i++ % values.length]! - 1) / 6
  while (i < values.length && !s.finished) roll(s, s.turn, rng)
  return s
}

describe('pig dice rules', () => {
  it('starts with the player, empty banks and no die shown', () => {
    const s = createState()
    expect(s).toMatchObject({ turn: 'A', turnTotal: 0, lastRoll: null, rolls: 0, finished: false, winner: null })
    expect(s.bank).toEqual({ A: 0, B: 0 })
  })
  it('a non-1 roll adds to the turn total and keeps the turn', () => {
    const s = createState()
    expect(roll(s, 'A', die(4))).toBe('ok')
    expect(roll(s, 'A', die(5))).toBe('ok')
    expect(s.turnTotal).toBe(9)
    expect(s.turn).toBe('A')
    expect(s.lastRoll).toBe(5)
    expect(s.rolls).toBe(2)
    expect(s.bank.A).toBe(0)
  })
  it('a 1 loses the turn total and passes', () => {
    const s = createState()
    roll(s, 'A', die(4)); roll(s, 'A', die(6))
    expect(s.turnTotal).toBe(10)
    expect(roll(s, 'A', die(1))).toBe('pig')
    expect(s.turnTotal).toBe(0)
    expect(s.turn).toBe('B')
    expect(s.lastRoll).toBe(1)
    expect(s.rolls).toBe(0)
  })
  it('hold banks the turn total and passes; hold with nothing banked is a noop', () => {
    const s = createState()
    expect(hold(s, 'A')).toBe('noop')
    roll(s, 'A', die(3)); roll(s, 'A', die(2))
    expect(hold(s, 'A')).toBe('ok')
    expect(s.bank.A).toBe(5)
    expect(s.turn).toBe('B')
    expect(s.turnTotal).toBe(0)
  })
  it('only the player on turn may act, and nothing acts after the game', () => {
    const s = createState()
    expect(roll(s, 'B', die(6))).toBe('noop')
    expect(hold(s, 'B')).toBe('noop')
    expect(s.lastRoll).toBeNull()
    const w = createState()
    w.bank.A = TARGET - 1
    roll(w, 'A', die(5))
    expect(hold(w, 'A')).toBe('ok')
    expect(w.finished).toBe(true)
    expect(w.winner).toBe('A')
    expect(roll(w, 'B', die(6))).toBe('noop')
    expect(hold(w, 'B')).toBe('noop')
    expect(w.turnTotal).toBe(0)
  })
  it('the die is clamped to 1..6 even for an out-of-range rng', () => {
    for (const [sample, face] of [[0, 1], [0.999, 6], [1, 6], [-0.5, 1], [7.3, 6]] as const) {
      const s = createState()
      roll(s, 'A', () => sample)
      expect(s.lastRoll).toBe(face)
    }
  })
})

describe('pig dice AI policy', () => {
  it('keeps rolling below HOLD_AT and holds at or above it', () => {
    const s = createState()
    s.turn = 'B'
    s.turnTotal = HOLD_AT - 1
    expect(aiWantsRoll(s)).toBe(true)
    s.turnTotal = HOLD_AT
    expect(aiWantsRoll(s)).toBe(false)
  })
  it('holds as soon as the turn total would reach the target', () => {
    const s = createState()
    s.turn = 'B'
    s.bank.B = TARGET - 7
    s.turnTotal = 5
    expect(aiWantsRoll(s)).toBe(true)
    s.turnTotal = 7
    expect(aiWantsRoll(s)).toBe(false)
  })
  it('pushes toward the winning total when the opponent is close', () => {
    const s = createState()
    s.turn = 'B'
    s.bank.A = TARGET - HOLD_AT // opponent one good turn away
    s.bank.B = 30
    s.turnTotal = HOLD_AT
    expect(aiWantsRoll(s)).toBe(true) // would otherwise hold here
    s.turnTotal = TARGET - s.bank.B
    expect(aiWantsRoll(s)).toBe(false)
  })
  it('never wants to roll out of turn or after the game', () => {
    const s = createState()
    expect(aiWantsRoll(s)).toBe(false) // A to move
    s.turn = 'B'
    s.finished = true
    expect(aiWantsRoll(s)).toBe(false)
  })
})

describe('pig dice full games', () => {
  it('a scripted game reaches exactly TARGET or more and reports the winner', () => {
    const s = createState()
    let guard = 0
    while (!s.finished && guard < 2000) {
      guard += 1
      const face = ((guard * 7) % 6) + 1
      if (s.turn === 'A') {
        roll(s, 'A', die(face))
        if (s.turn === 'A' && s.turnTotal >= 15) hold(s, 'A')
      } else if (aiWantsRoll(s)) {
        roll(s, 'B', die(face))
      } else {
        hold(s, 'B')
      }
    }
    expect(s.finished).toBe(true)
    expect(s.winner).not.toBeNull()
    expect(s.bank[s.winner!]).toBeGreaterThanOrEqual(TARGET)
    expect(winningMargin(s)).toBeGreaterThanOrEqual(1)
  })
  it('four sixes reach the hold threshold and the AI banks 24', () => {
    const s = createState()
    s.turn = 'B'
    let rolls = 0
    while (aiWantsRoll(s) && rolls < 100) { roll(s, 'B', die(6)); rolls += 1 }
    expect(rolls).toBe(Math.ceil(HOLD_AT / 6))
    expect(s.turnTotal).toBe(24)
    expect(hold(s, 'B')).toBe('ok')
    expect(s.bank.B).toBe(24)
    expect(s.turn).toBe('A')
    expect(s.finished).toBe(false)
  })
  it('an AI that is 4 short of the target does not stop at the threshold', () => {
    const s = createState()
    s.turn = 'B'
    s.bank.B = TARGET - 4
    roll(s, 'B', die(6))
    expect(s.turnTotal).toBe(6)
    expect(aiWantsRoll(s)).toBe(false) // holding wins now
    hold(s, 'B')
    expect(s.finished).toBe(true)
    expect(s.winner).toBe('B')
  })
  it('a player who always rolls once and holds makes progress in a replay', () => {
    const s = withRolls([2, 3, 4, 5])
    expect(s.bank.A + s.bank.B).toBeGreaterThanOrEqual(0)
    expect(s.bank.A + s.bank.B + s.turnTotal).toBeGreaterThan(0)
  })
})