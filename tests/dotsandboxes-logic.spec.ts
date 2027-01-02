import { describe, expect, it } from 'vitest'
import {
  boxesOfEdge, chooseAiEdge, createState, edgeFromKey, edgesOfBox, isLegal, leader, legalEdges, N,
  placeEdge, sacrificeCost, sides, type DotsState, type Edge,
} from '../src/client/games/dotsandboxes/logic.ts'

const H = (i: number): Edge => ({ kind: 'h', i })
const V = (i: number): Edge => ({ kind: 'v', i })

/** Always pick the first candidate. */
const first = (): number => 0
/** Always pick the last candidate. */
const last = (): number => 0.999

/** Lay edges (alternation irrelevant: pass the desired turn in). */
function lay(edges: Edge[]): DotsState {
  const s = createState()
  for (const e of edges) expect(placeEdge(s, e)).toBe('ok')
  return s
}

/** Surround box 0 with three sides: top, left, bottom. */
function threeSidedBox0(): DotsState {
  return lay([H(0), V(0), H(N)])
}

describe('dots and boxes geometry', () => {
  it('fresh state has 40 legal edges and no owners', () => {
    const s = createState()
    // Horizontal: 5 rows x 4 columns; vertical: 4 rows x 5 columns.
    expect(s.h).toHaveLength(20)
    expect(s.v).toHaveLength(20)
    expect(legalEdges(s)).toHaveLength(40)
    expect(s.owners.every(o => o === null)).toBe(true)
    expect(s.finished).toBe(false)
  })
  it('edgesOfBox lists the four bounding edges of every box', () => {
    for (let b = 0; b < N * N; b += 1) {
      const edges = edgesOfBox(b)
      expect(edges).toHaveLength(4)
      for (const e of edges) expect(boxesOfEdge(e)).toContain(b)
    }
    expect(edgesOfBox(0)).toEqual([H(0), H(4), V(0), V(4)])
  })
  it('corner edges touch one box, inner edges touch two, inverting edgesOfBox', () => {
    expect(boxesOfEdge(H(0))).toEqual([0])
    expect(boxesOfEdge(H(4))).toEqual([0, 4]) // between rows 0 and 1
    expect(boxesOfEdge(H(19))).toEqual([15]) // bottom border, last column
    expect(boxesOfEdge(V(0))).toEqual([0]) // left border, row 0
    expect(boxesOfEdge(V(1))).toEqual([4]) // left border, row 1
    expect(boxesOfEdge(V(4))).toEqual([0, 1]) // between columns 0 and 1, row 0
    expect(boxesOfEdge(V(11))).toEqual([13, 14]) // between columns 2 and 3, row 3
    for (let i = 0; i < 20; i += 1) {
      for (const b of boxesOfEdge(H(i))) expect(edgesOfBox(b)).toContainEqual(H(i))
      for (const b of boxesOfEdge(V(i))) expect(edgesOfBox(b)).toContainEqual(V(i))
    }
  })
})

describe('dots and boxes rules', () => {
  it('rejects an edge twice and out-of-range indices', () => {
    const s = createState()
    expect(placeEdge(s, H(3))).toBe('ok')
    expect(placeEdge(s, H(3))).toBe('taken')
    expect(isLegal(s, H(3))).toBe(false)
    expect(placeEdge(s, H(25))).toBe('taken')
    expect(placeEdge(s, V(-1))).toBe('taken')
    expect(placeEdge(s, { kind: 'h', i: 1.5 })).toBe('taken')
  })
  it('a non-completing edge passes the turn; a completing edge keeps it', () => {
    const s = threeSidedBox0() // A placed 3 edges; turn is now B
    expect(s.turn).toBe('B')
    expect(sides(s, 0)).toBe(3)
    expect(placeEdge(s, V(4))).toBe('ok')
    expect(s.owners[0]).toBe('B')
    expect(s.score.B).toBe(1)
    expect(s.turn).toBe('B') // extra turn
    expect(placeEdge(s, H(5))).toBe('ok')
    expect(s.turn).toBe('A')
  })
  it('one edge can complete two boxes at once and credits both', () => {
    // Boxes 0 and 1 share the vertical edge V(4); give each three other sides.
    // Box 1's other sides: top H(1), right V(8), bottom H(5).
    const s = lay([H(0), V(0), H(4), H(1), V(8), H(5)])
    expect(s.turn).toBe('A') // three passes -> A
    expect(sides(s, 0)).toBe(3)
    expect(sides(s, 1)).toBe(3)
    placeEdge(s, V(4))
    expect(s.owners[0]).toBe('A')
    expect(s.owners[1]).toBe('A')
    expect(s.score.A).toBe(2)
    expect(s.turn).toBe('A')
  })
  it('the game ends exactly when every box is owned and the leader is right', () => {
    let s = createState()
    let guard = 0
    while (!s.finished && guard < 100) {
      guard += 1
      const key = chooseAiEdge(s, first)
      expect(key).toBeGreaterThanOrEqual(0)
      placeEdge(s, edgeFromKey(s, key)!)
    }
    expect(s.finished).toBe(true)
    expect(s.owners.every(o => o !== null)).toBe(true)
    expect(s.score.A + s.score.B).toBe(N * N)
    expect(legalEdges(s)).toHaveLength(0)
    expect(leader(s)).toBe(s.score.A === s.score.B ? null : s.score.A > s.score.B ? 'A' : 'B')
    expect(placeEdge(s, H(2))).toBe('taken')
    expect(chooseAiEdge(s)).toBe(-1)
  })
})

describe('dots and boxes AI', () => {
  it('completes an available box before anything else', () => {
    const s = threeSidedBox0() // turn B
    expect(chooseAiEdge(s, first)).toBe(20 + 4) // V(4)
  })
  it('prefers a safe edge over creating a three-sided box', () => {
    // Two sides on box 0 (top, left): a third side would hand the opponent the box.
    const s = lay([H(0), V(0)]) // turn A
    for (const rng of [first, last]) {
      const key = chooseAiEdge(s, rng)
      const e = edgeFromKey(s, key)!
      expect([H(4), V(4)]).not.toContainEqual(e)
      const after = createState()
      void after
      const copy = lay([H(0), V(0)])
      placeEdge(copy, e)
      for (let b = 0; b < N * N; b += 1) expect(sides(copy, b)).toBeLessThanOrEqual(2)
    }
  })
  it('sacrificeCost counts the chain the opponent takes after a forced edge', () => {
    const s = threeSidedBox0()
    // If A is forced to play V(4) here it completes the box itself (cost 0).
    s.turn = 'A'
    expect(sacrificeCost(s, V(4))).toBe(0) // completing never passes the turn
    // Any other edge: B then takes box 0 -> cost 1.
    expect(sacrificeCost(s, H(7))).toBe(1)
  })
  it('never loses a box race against a random player by illegal or no moves', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      let x = seed
      const rng = (): number => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648 }
      const s = createState()
      let steps = 0
      while (!s.finished && steps < 200) {
        steps += 1
        if (s.turn === 'A') {
          const legal = legalEdges(s)
          placeEdge(s, legal[Math.floor(rng() * legal.length)]!)
        } else {
          const key = chooseAiEdge(s, rng)
          expect(key).toBeGreaterThanOrEqual(0)
          placeEdge(s, edgeFromKey(s, key)!)
        }
      }
      expect(s.finished).toBe(true)
      expect(s.score.A + s.score.B).toBe(16)
    }
  })
})