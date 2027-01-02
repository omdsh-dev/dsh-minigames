/**
 * Dots and Boxes pure logic on an N x N grid of boxes. Edges are addressed as
 * { kind: 'h' | 'v', i }: horizontal edge i spans columns at row i
 * (0..N, N+1 rows of N edges); vertical edge i spans rows at column i
 * (N rows of N+1 edges). Completing a box grants another turn; otherwise the
 * turn passes. The AI takes any completable box, otherwise avoids creating a
 * three-sided box, and when forced to give one away picks the cheapest chain.
 */

export const N = 4
export type Player = 'A' | 'B'
export type EdgeKind = 'h' | 'v'
export interface Edge { readonly kind: EdgeKind; readonly i: number }

export interface DotsState {
  /** Horizontal edges, length (N + 1) * N. */
  readonly h: boolean[]
  /** Vertical edges, length N * (N + 1). */
  readonly v: boolean[]
  /** Box owner by row-major index; null when open. */
  readonly owners: (Player | null)[]
  turn: Player
  readonly score: Record<Player, number>
  finished: boolean
}

/** A fresh board. */
export function createState(): DotsState {
  return {
    h: Array<boolean>((N + 1) * N).fill(false),
    v: Array<boolean>(N * (N + 1)).fill(false),
    owners: Array<Player | null>(N * N).fill(null),
    turn: 'A',
    score: { A: 0, B: 0 },
    finished: false,
  }
}

/** Whether the edge is unplaced and in range. */
export function isLegal(state: DotsState, edge: Edge): boolean {
  const arr = edge.kind === 'h' ? state.h : state.v
  if (!Number.isInteger(edge.i) || edge.i < 0 || edge.i >= arr.length) return false
  return !arr[edge.i] && !state.finished
}

/** All unplaced edges. */
export function legalEdges(state: DotsState): Edge[] {
  const out: Edge[] = []
  state.h.forEach((taken, i) => { if (!taken) out.push({ kind: 'h', i }) })
  state.v.forEach((taken, i) => { if (!taken) out.push({ kind: 'v', i }) })
  return out
}

/** Box indices (0..N*N-1) adjacent to an edge; corners touch one box. */
export function boxesOfEdge(edge: Edge): number[] {
  if (edge.kind === 'h') {
    const row = Math.floor(edge.i / N)
    const col = edge.i % N
    const out: number[] = []
    if (row > 0) out.push((row - 1) * N + col) // box above
    if (row < N) out.push(row * N + col) // box below
    return out
  }
  const row = edge.i % N
  const col = Math.floor(edge.i / N)
  const out: number[] = []
  if (col > 0) out.push(row * N + col - 1) // box to the left
  if (col < N) out.push(row * N + col) // box to the right
  return out
}

/** Edges bounding a box. */
export function edgesOfBox(box: number): Edge[] {
  const row = Math.floor(box / N)
  const col = box % N
  return [
    { kind: 'h', i: row * N + col }, // top
    { kind: 'h', i: (row + 1) * N + col }, // bottom
    { kind: 'v', i: col * N + row }, // left
    { kind: 'v', i: (col + 1) * N + row }, // right
  ]
}

/** Number of placed edges around a box (0..4). */
export function sides(state: DotsState, box: number): number {
  let n = 0
  for (const e of edgesOfBox(box)) {
    if ((e.kind === 'h' ? state.h : state.v)[e.i]) n += 1
  }
  return n
}

/** Who owns the most boxes; null on a tie. */
export function leader(state: DotsState): Player | null {
  if (state.score.A === state.score.B) return null
  return state.score.A > state.score.B ? 'A' : 'B'
}

export type PlaceResult = 'taken' | 'ok'

/**
 * Place an edge for the current player. Completing at least one box keeps the
 * turn and credits every completed box; otherwise the turn passes. Returns
 * 'taken' when the edge is already placed or the game is over (no change).
 */
export function placeEdge(state: DotsState, edge: Edge): PlaceResult {
  if (!isLegal(state, edge)) return 'taken'
  const arr = edge.kind === 'h' ? state.h : state.v
  arr[edge.i] = true
  let completed = 0
  for (const box of boxesOfEdge(edge)) {
    if (state.owners[box] === null && sides(state, box) === 4) {
      state.owners[box] = state.turn
      state.score[state.turn] += 1
      completed += 1
    }
  }
  if (completed === 0) state.turn = state.turn === 'A' ? 'B' : 'A'
  if (state.owners.every(o => o !== null)) state.finished = true
  return 'ok'
}

/** Boxes with exactly three sides that the current player could complete now. */
function completableBoxes(state: DotsState): number[] {
  const out: number[] = []
  for (let b = 0; b < N * N; b += 1) {
    if (state.owners[b] === null && sides(state, b) === 3) out.push(b)
  }
  return out
}

/**
 * Count the boxes the opponent takes after `edge` is placed and the turn
 * passes: they keep completing every three-sided box (each completion may
 * expose another) until none is left. Upper-bounded by the open box count.
 */
export function sacrificeCost(state: DotsState, edge: Edge): number {
  const sim: DotsState = {
    h: [...state.h], v: [...state.v], owners: [...state.owners],
    turn: state.turn === 'A' ? 'B' : 'A',
    score: { A: state.score.A, B: state.score.B },
    finished: false,
  }
  const arr = edge.kind === 'h' ? sim.h : sim.v
  arr[edge.i] = true
  let given = 0
  for (let guard = 0; guard < N * N; guard += 1) {
    const box = completableBoxes(sim)[0]
    if (box === undefined) break
    sim.owners[box] = sim.turn
    sim.score[sim.turn] += 1
    given += 1
  }
  return given
}

/**
 * The AI's edge for the current player: a completable box's missing edge if
 * any; else an edge that creates no three-sided box; else the edge whose
 * follow-up costs the fewest boxes. Ties break randomly. -1 when full.
 */
export function chooseAiEdge(state: DotsState, rng: () => number = Math.random): number {
  const legal = legalEdges(state)
  if (legal.length === 0) return -1
  const key = (e: Edge): number => e.kind === 'h' ? e.i : state.h.length + e.i
  const pick = (edges: Edge[]): number => key(edges[Math.min(edges.length - 1, Math.floor(rng() * edges.length))]!)

  // 1. Complete a box.
  const completing = legal.filter(e => boxesOfEdge(e).some(b => state.owners[b] === null && sides(state, b) === 3))
  if (completing.length > 0) return pick(completing)

  // 2. Do not create a three-sided box.
  const safe = legal.filter(e => boxesOfEdge(e).every(b => state.owners[b] !== null || sides(state, b) <= 1))
  if (safe.length > 0) return pick(safe)

  // 3. Forced: give away the shortest chain.
  let bestCost = Infinity
  let best: Edge[] = []
  for (const e of legal) {
    const cost = sacrificeCost(state, e)
    if (cost < bestCost) { bestCost = cost; best = [e] }
    else if (cost === bestCost) best.push(e)
  }
  return pick(best)
}

/** Decode an AI edge key back to an Edge (-1 -> null). */
export function edgeFromKey(state: DotsState, key: number): Edge | null {
  if (key < 0) return null
  if (key < state.h.length) return { kind: 'h', i: key }
  return { kind: 'v', i: key - state.h.length }
}
