/**
 * Tic-tac-toe pure logic: a 3x3 board, X moves first, three in a row wins.
 * The AI plays a perfect minimax (it never loses) and breaks ties between
 * equally good moves randomly, so repeated games do not feel scripted.
 * Deterministic functions over a plain state object; the rng is injected.
 */

export type Mark = 'X' | 'O'
export type Cell = Mark | null
/** Row-major 3x3 board. */
export type Board = Cell[]
export type Outcome = 'playing' | 'draw' | Mark

/** The eight winning lines as cell indices. */
export const LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
]

/** An empty board. */
export function createBoard(): Board {
  return Array<Cell>(9).fill(null)
}

/** Indices of the line won by `mark`, or null when `mark` has not won. */
export function winningLine(board: Board, mark: Mark): number[] | null {
  for (const line of LINES) {
    if (line.every(i => board[i] === mark)) return [...line]
  }
  return null
}

/** Current outcome of the board. */
export function outcome(board: Board): Outcome {
  if (winningLine(board, 'X') !== null) return 'X'
  if (winningLine(board, 'O') !== null) return 'O'
  return board.every(c => c !== null) ? 'draw' : 'playing'
}

/** Empty cell indices in ascending order. */
export function legalMoves(board: Board): number[] {
  const moves: number[] = []
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === null) moves.push(i)
  }
  return moves
}

/**
 * Place a mark. Returns false (and leaves the board untouched) when the
 * game is over, the cell is occupied, or the index is out of range.
 */
export function place(board: Board, index: number, mark: Mark): boolean {
  if (!Number.isInteger(index) || index < 0 || index >= board.length) return false
  if (outcome(board) !== 'playing' || board[index] !== null) return false
  board[index] = mark
  return true
}

/**
 * Alpha-beta minimax score of the board for `mark` (win +1, loss -1, draw
 * 0), with faster wins preferred through the remaining-move bonus so the AI
 * never dawdles. `turn` is the player to move.
 */
function minimax(board: Board, turn: Mark, mark: Mark, alpha: number, beta: number): number {
  const result = outcome(board)
  const remaining = legalMoves(board).length
  if (result === mark) return 1 + remaining
  if (result === 'draw') return 0
  if (result !== 'playing') return -1 - remaining
  const next: Mark = turn === 'X' ? 'O' : 'X'
  let best = turn === mark ? -Infinity : Infinity
  for (const move of legalMoves(board)) {
    board[move] = turn
    const score = minimax(board, next, mark, alpha, beta)
    board[move] = null
    if (turn === mark) {
      best = Math.max(best, score)
      alpha = Math.max(alpha, best)
    } else {
      best = Math.min(best, score)
      beta = Math.min(beta, best)
    }
    if (beta <= alpha) break
  }
  return best
}
/**
 * The AI's move for `mark`: one of the minimax-best moves, chosen at random
 * among equals. Returns -1 when no move is available.
 */
export function chooseAiMove(board: Board, mark: Mark, rng: () => number = Math.random): number {
  if (outcome(board) !== 'playing') return -1
  let bestScore = -Infinity
  let best: number[] = []
  for (const move of legalMoves(board)) {
    board[move] = mark
    const score = minimax(board, mark === 'X' ? 'O' : 'X', mark, -Infinity, Infinity)
    board[move] = null
    if (score > bestScore) { bestScore = score; best = [move] }
    else if (score === bestScore) best.push(move)
  }
  if (best.length === 0) return -1
  return best[Math.min(best.length - 1, Math.floor(rng() * best.length))]!
}