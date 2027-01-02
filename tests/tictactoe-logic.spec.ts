import { describe, expect, it } from 'vitest'
import {
  chooseAiMove, createBoard, legalMoves, outcome, place, winningLine, type Board, type Mark,
} from '../src/client/games/tictactoe/logic.ts'

/** Deterministic rng for tie-breaking. */
function seq(values: number[]): () => number {
  let i = 0
  return () => values[i++ % values.length]!
}

function boardOf(cells: string): Board {
  return [...cells].map(c => c === 'X' ? 'X' : c === 'O' ? 'O' : null)
}

/** Play a full game with both sides on the AI; returns the outcome. */
function selfPlay(rng: () => number): string {
  const board = createBoard()
  let turn: Mark = 'X'
  while (outcome(board) === 'playing') {
    const move = chooseAiMove(board, turn, rng)
    expect(move).toBeGreaterThanOrEqual(0)
    expect(place(board, move, turn)).toBe(true)
    turn = turn === 'X' ? 'O' : 'X'
  }
  return outcome(board)
}

describe('tictactoe rules', () => {
  it('starts empty with nine legal moves', () => {
    const board = createBoard()
    expect(board).toHaveLength(9)
    expect(legalMoves(board)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(outcome(board)).toBe('playing')
  })
  it('rejects occupied, out-of-range and post-game placements', () => {
    const board = createBoard()
    expect(place(board, 4, 'X')).toBe(true)
    expect(place(board, 4, 'O')).toBe(false)
    expect(board[4]).toBe('X')
    expect(place(board, -1, 'O')).toBe(false)
    expect(place(board, 9, 'O')).toBe(false)
    expect(place(board, 1.5, 'O')).toBe(false)
    place(board, 0, 'O'); place(board, 1, 'O'); place(board, 2, 'O')
    expect(place(board, 3, 'X')).toBe(false)
  })
  it('detects every winning line for both marks and ignores a mixed line', () => {
    const lines = ['012', '345', '678', '036', '147', '258', '048', '246']
    for (const l of lines) {
      const board = createBoard()
      for (const i of l) board[Number(i)] = 'X'
      expect(winningLine(board, 'X')).toEqual([...l].map(Number))
      expect(outcome(board)).toBe('X')
      expect(winningLine(board, 'O')).toBeNull()
    }
    const notWin = boardOf('XXOOOXXOO')
    expect(winningLine(notWin, 'X')).toBeNull()
    expect(winningLine(notWin, 'O')).toBeNull()
  })
  it('reports a draw on a full board without a line', () => {
    // X: 0,2,3,7,8  O: 1,4,5,6 — no line for either.
    expect(outcome(boardOf('XOXXOOOXX'))).toBe('draw')
    expect(outcome(boardOf('XXXOOOOXX'))).toBe('X') // a full board can still have a line
  })
})

describe('tictactoe AI', () => {
  it('takes an immediate win over a block', () => {
    // O wins now at 2 (0-1-2); X threatens 7 (6-7-8). Winning outranks blocking.
    const board = boardOf('OO.XX.X..')
    for (const rng of [seq([0]), seq([0.99])]) {
      expect(chooseAiMove(board, 'O', rng)).toBe(2)
    }
  })
  it('blocks an immediate threat it cannot outrun', () => {
    // X needs 2 to win; O has no win of its own, so 2 is the only non-losing move.
    for (const rng of [seq([0]), seq([0.5]), seq([0.99])]) {
      expect(chooseAiMove(boardOf('XX....O..'), 'O', rng)).toBe(2)
      expect(chooseAiMove(boardOf('X..X....O'), 'O', rng)).toBe(6) // column
      expect(chooseAiMove(boardOf('X...X....'), 'O', rng)).toBe(8) // diagonal
    }
  })
  it('prefers the fastest win to a slower one', () => {
    // O wins now at 2, or plays 4 for a double threat that wins later.
    // Both win; the immediate one scores higher, so no tie-break can pick 4.
    const board = boardOf('OO.XX.X..')
    expect(chooseAiMove(board, 'O', seq([0.99]))).toBe(2)
    expect(chooseAiMove(board, 'O', seq([0]))).toBe(2)
  })
  it('breaks ties between equally good moves using the rng', () => {
    const board = createBoard()
    const seen = new Set<number>()
    for (let k = 0; k < 9; k += 1) seen.add(chooseAiMove(board, 'X', seq([(k + 0.5) / 9])))
    expect(seen.size).toBeGreaterThan(1)
    for (const move of seen) expect(legalMoves(board)).toContain(move)
  })
  it('never loses against a random first player, regardless of tie-breaks', () => {
    for (let seed = 0; seed < 60; seed += 1) {
      let s = seed * 7919 + 1
      const rng = (): number => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 }
      const board = createBoard()
      while (outcome(board) === 'playing') {
        const moves = legalMoves(board)
        place(board, moves[Math.floor(rng() * moves.length)]!, 'X')
        if (outcome(board) !== 'playing') break
        const reply = chooseAiMove(board, 'O', rng)
        expect(reply).toBeGreaterThanOrEqual(0)
        place(board, reply, 'O')
      }
      expect(outcome(board)).not.toBe('X')
    }
  })
  it('never loses when it moves first either', () => {
    for (let seed = 0; seed < 60; seed += 1) {
      let s = seed * 104729 + 3
      const rng = (): number => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 }
      const board = createBoard()
      while (outcome(board) === 'playing') {
        place(board, chooseAiMove(board, 'O', rng), 'O')
        if (outcome(board) !== 'playing') break
        const moves = legalMoves(board)
        place(board, moves[Math.floor(rng() * moves.length)]!, 'X')
      }
      expect(outcome(board)).not.toBe('X')
    }
  })
  it('perfect play against itself always draws', () => {
    for (let seed = 0; seed < 10; seed += 1) {
      expect(selfPlay(seq([seed / 10, (seed + 3) / 10, (seed + 7) / 10]))).toBe('draw')
    }
  })
  it('returns -1 when the game is over', () => {
    const board = boardOf('XXXOO....')
    expect(chooseAiMove(board, 'O')).toBe(-1)
    expect(chooseAiMove(boardOf('XOXXOXOXX'), 'X')).toBe(-1)
  })
})