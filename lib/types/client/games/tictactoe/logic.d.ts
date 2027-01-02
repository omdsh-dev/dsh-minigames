/**
 * Tic-tac-toe pure logic: a 3x3 board, X moves first, three in a row wins.
 * The AI plays a perfect minimax (it never loses) and breaks ties between
 * equally good moves randomly, so repeated games do not feel scripted.
 * Deterministic functions over a plain state object; the rng is injected.
 */
export type Mark = 'X' | 'O';
export type Cell = Mark | null;
/** Row-major 3x3 board. */
export type Board = Cell[];
export type Outcome = 'playing' | 'draw' | Mark;
/** The eight winning lines as cell indices. */
export declare const LINES: readonly (readonly [number, number, number])[];
/** An empty board. */
export declare function createBoard(): Board;
/** Indices of the line won by `mark`, or null when `mark` has not won. */
export declare function winningLine(board: Board, mark: Mark): number[] | null;
/** Current outcome of the board. */
export declare function outcome(board: Board): Outcome;
/** Empty cell indices in ascending order. */
export declare function legalMoves(board: Board): number[];
/**
 * Place a mark. Returns false (and leaves the board untouched) when the
 * game is over, the cell is occupied, or the index is out of range.
 */
export declare function place(board: Board, index: number, mark: Mark): boolean;
/**
 * The AI's move for `mark`: one of the minimax-best moves, chosen at random
 * among equals. Returns -1 when no move is available.
 */
export declare function chooseAiMove(board: Board, mark: Mark, rng?: () => number): number;
