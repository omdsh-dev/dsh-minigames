import { describe, expect, it } from 'vitest'
import { createBoard, outcome, place, type Board } from '../src/client/games/tictactoe/logic.ts'
import { cellAt, cellCenter, LOGICAL_H as TTT_H, LOGICAL_W as TTT_W, renderTicTacToe } from '../src/client/games/tictactoe/render.ts'
import { chooseAiEdge, createState as createDots, edgeFromKey, placeEdge, type DotsState, type Edge } from '../src/client/games/dotsandboxes/logic.ts'
import { edgeAt, edgeMid, LOGICAL_H as DOTS_H, LOGICAL_W as DOTS_W, renderDots } from '../src/client/games/dotsandboxes/render.ts'
import { aiWantsRoll, createState as createPig, hold, roll, type PigState } from '../src/client/games/pigdice/logic.ts'
import { LOGICAL_H as PIG_H, LOGICAL_W as PIG_W, renderPig } from '../src/client/games/pigdice/render.ts'

/** A permissive fake 2D context: every method is a no-op, measureText and
 * gradients return plausible objects, property writes are accepted. */
function fakeCtx(): CanvasRenderingContext2D {
  const target: Record<string, unknown> = {}
  return new Proxy(target, {
    get(obj, prop: string) {
      if (prop in obj) return obj[prop]
      if (prop === 'measureText') return () => ({ width: 10 })
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop: () => {} })
      return () => {}
    },
    set(obj, prop: string, value) { obj[prop] = value; return true },
  }) as unknown as CanvasRenderingContext2D
}

function midGame(): Board {
  const b = createBoard()
  place(b, 0, 'X'); place(b, 4, 'O'); place(b, 8, 'X')
  return b
}

describe('tic-tac-toe renderer', () => {
  it('draws empty, hover, mid-game, paused, won and drawn states', () => {
    const ctx = fakeCtx()
    const record = { w: 1, d: 2, l: 3 }
    const empty = createBoard()
    renderTicTacToe(ctx, { board: empty, outcome: 'playing', hover: -1, record, aiThinking: false }, false)
    renderTicTacToe(ctx, { board: empty, outcome: 'playing', hover: 4, record, aiThinking: true }, false)
    const mid = midGame()
    renderTicTacToe(ctx, { board: mid, outcome: outcome(mid), hover: 2, record, aiThinking: false }, false)
    renderTicTacToe(ctx, { board: mid, outcome: outcome(mid), hover: 4, record, aiThinking: false }, true)
    const won = createBoard()
    place(won, 0, 'X'); place(won, 3, 'O'); place(won, 1, 'X'); place(won, 4, 'O'); place(won, 2, 'X')
    expect(outcome(won)).toBe('X')
    renderTicTacToe(ctx, { board: won, outcome: 'X', hover: 8, record, aiThinking: false }, false)
    const drawn = createBoard()
    ;[...'XOXXOOOXX'].forEach((c, i) => { drawn[i] = c as 'X' | 'O' })
    expect(outcome(drawn)).toBe('draw')
    renderTicTacToe(ctx, { board: drawn, outcome: 'draw', hover: -1, record, aiThinking: false }, true)
    renderTicTacToe(ctx, { board: mid, outcome: 'O', hover: -1, record, aiThinking: false }, false)
  })

  it('hit testing maps every cell centre and rejects the margins', () => {
    for (let i = 0; i < 9; i += 1) {
      const { x, y } = cellCenter(i)
      expect(cellAt(x, y)).toBe(i)
    }
    expect(cellAt(1, 1)).toBe(-1)
    expect(cellAt(TTT_W - 1, 1)).toBe(-1)
    expect(cellAt(1, TTT_H - 1)).toBe(-1)
    expect(cellAt(TTT_W + 10, TTT_H + 10)).toBe(-1)
    expect(TTT_W).toBeGreaterThan(0)
  })
})

describe('dots and boxes renderer', () => {
  it('draws every stage of a full AI-vs-AI game', () => {
    const ctx = fakeCtx()
    const s: DotsState = createDots()
    renderDots(ctx, { state: s, hover: null, aiThinking: false }, false)
    let hover: Edge | null = { kind: 'h', i: 0 }
    let guard = 0
    while (!s.finished && guard < 100) {
      guard += 1
      renderDots(ctx, { state: s, hover, aiThinking: false }, false)
      const key = chooseAiEdge(s, () => 0)
      const edge = key < 0 ? null : edgeFromKey(s, key)
      if (edge === null) break
      placeEdge(s, edge)
      hover = edge
      renderDots(ctx, { state: s, hover: null, aiThinking: s.turn === 'B' }, guard % 7 === 0)
    }
    expect(s.finished).toBe(true)
    renderDots(ctx, { state: s, hover: null, aiThinking: false }, false)
    renderDots(ctx, { state: s, hover: null, aiThinking: false }, true)
    const tie = createDots()
    tie.score.A = 8; tie.score.B = 8; tie.finished = true // drawn overlay branch
    renderDots(ctx, { state: tie, hover: null, aiThinking: false }, false)
  })

  it('edgeAt returns the nearest unplaced edge within reach and nothing far away', () => {
    const s = createDots()
    const top = edgeMid({ kind: 'h', i: 0 })
    expect(edgeAt(s, top.x, top.y)).toEqual({ kind: 'h', i: 0 })
    expect(edgeAt(s, top.x + 3, top.y - 3)).toEqual({ kind: 'h', i: 0 })
    expect(edgeAt(s, 1, 1)).toBeNull() // lattice corner, equidistant from nothing close
    expect(edgeAt(s, DOTS_W - 1, DOTS_H - 1)).toBeNull() // outside the lattice
    expect(edgeAt(s, DOTS_W / 2, 1)).toBeNull() // HUD strip
    placeEdge(s, { kind: 'h', i: 0 })
    expect(edgeAt(s, top.x, top.y)).not.toEqual({ kind: 'h', i: 0 })
    const inner = edgeMid({ kind: 'v', i: 6 })
    expect(edgeAt(s, inner.x, inner.y)).toEqual({ kind: 'v', i: 6 })
  })
})

describe('pig dice renderer', () => {
  it('draws the opening, a running turn, a pig, the AI turn and both endings', () => {
    const ctx = fakeCtx()
    let s: PigState = createPig()
    renderPig(ctx, { state: s, aiThinking: false }, false)
    roll(s, 'A', () => 4 / 6); roll(s, 'A', () => 5 / 6)
    renderPig(ctx, { state: s, aiThinking: false }, false)
    renderPig(ctx, { state: s, aiThinking: false }, true)
    roll(s, 'A', () => 0)
    expect(s.turn).toBe('B')
    renderPig(ctx, { state: s, aiThinking: true }, false)
    let guard = 0
    while (!s.finished && guard < 500) {
      guard += 1
      if (aiWantsRoll(s)) roll(s, 'B', () => 4 / 6)
      else hold(s, 'B')
      if (s.turn === 'A') { roll(s, 'A', () => 4 / 6); if (s.turn === 'A') hold(s, 'A') }
      renderPig(ctx, { state: s, aiThinking: s.turn === 'B' }, false)
    }
    expect(s.finished).toBe(true)
    renderPig(ctx, { state: s, aiThinking: false }, false)
    renderPig(ctx, { state: s, aiThinking: false }, true)
    const other: PigState = { ...s, winner: s.winner === 'A' ? 'B' : 'A' }
    renderPig(ctx, { state: other, aiThinking: false }, false) // the other ending
    expect(PIG_W).toBeGreaterThan(0)
    expect(PIG_H).toBeGreaterThan(0)
  })
})
