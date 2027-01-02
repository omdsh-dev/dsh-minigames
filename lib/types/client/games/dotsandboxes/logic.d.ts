/**
 * Dots and Boxes pure logic on an N x N grid of boxes. Edges are addressed as
 * { kind: 'h' | 'v', i }: horizontal edge i spans columns at row i
 * (0..N, N+1 rows of N edges); vertical edge i spans rows at column i
 * (N rows of N+1 edges). Completing a box grants another turn; otherwise the
 * turn passes. The AI takes any completable box, otherwise avoids creating a
 * three-sided box, and when forced to give one away picks the cheapest chain.
 */
export declare const N = 4;
export type Player = 'A' | 'B';
export type EdgeKind = 'h' | 'v';
export interface Edge {
    readonly kind: EdgeKind;
    readonly i: number;
}
export interface DotsState {
    /** Horizontal edges, length (N + 1) * N. */
    readonly h: boolean[];
    /** Vertical edges, length N * (N + 1). */
    readonly v: boolean[];
    /** Box owner by row-major index; null when open. */
    readonly owners: (Player | null)[];
    turn: Player;
    readonly score: Record<Player, number>;
    finished: boolean;
}
/** A fresh board. */
export declare function createState(): DotsState;
/** Whether the edge is unplaced and in range. */
export declare function isLegal(state: DotsState, edge: Edge): boolean;
/** All unplaced edges. */
export declare function legalEdges(state: DotsState): Edge[];
/** Box indices (0..N*N-1) adjacent to an edge; corners touch one box. */
export declare function boxesOfEdge(edge: Edge): number[];
/** Edges bounding a box. */
export declare function edgesOfBox(box: number): Edge[];
/** Number of placed edges around a box (0..4). */
export declare function sides(state: DotsState, box: number): number;
/** Who owns the most boxes; null on a tie. */
export declare function leader(state: DotsState): Player | null;
export type PlaceResult = 'taken' | 'ok';
/**
 * Place an edge for the current player. Completing at least one box keeps the
 * turn and credits every completed box; otherwise the turn passes. Returns
 * 'taken' when the edge is already placed or the game is over (no change).
 */
export declare function placeEdge(state: DotsState, edge: Edge): PlaceResult;
/**
 * Count the boxes the opponent takes after `edge` is placed and the turn
 * passes: they keep completing every three-sided box (each completion may
 * expose another) until none is left. Upper-bounded by the open box count.
 */
export declare function sacrificeCost(state: DotsState, edge: Edge): number;
/**
 * The AI's edge for the current player: a completable box's missing edge if
 * any; else an edge that creates no three-sided box; else the edge whose
 * follow-up costs the fewest boxes. Ties break randomly. -1 when full.
 */
export declare function chooseAiEdge(state: DotsState, rng?: () => number): number;
/** Decode an AI edge key back to an Edge (-1 -> null). */
export declare function edgeFromKey(state: DotsState, key: number): Edge | null;
