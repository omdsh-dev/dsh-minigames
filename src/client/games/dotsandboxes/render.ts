/**
 * Dots and Boxes canvas renderer: a 5x5 dot lattice with placed edges in the
 * owner's colour, filled boxes with an initial, a hovered edge preview, and a
 * score HUD. Uses the shared visual kit (../theme.ts).
 */
import { boxesOfEdge, N, type DotsState, type Edge, type Player } from './logic.ts'
import { THEME, accent, drawBackground, drawOverlay, glow, hudPair, noGlow } from '../theme.ts'

export const GAP = 56
export const MARGIN = 18
export const HUD_H = 32
export const GRID_W = N * GAP
export const BOARD_W = GRID_W + MARGIN * 2
export const BOARD_H = GRID_W + MARGIN * 2
export const LOGICAL_W = BOARD_W
export const LOGICAL_H = HUD_H + BOARD_H

/** Hit radius around an edge's midpoint. */
export const HIT_R = 12

export const PLAYER_COLOR: Record<Player, string> = { A: accent(0), B: accent(4) }

/** Visual snapshot the glue hands to the renderer. */
export interface DotsView {
  readonly state: DotsState
  readonly hover: Edge | null
  readonly aiThinking: boolean
}

/** Dot position (lattice coordinates 0..N). */
export function dot(col: number, row: number): { x: number; y: number } {
  return { x: MARGIN + col * GAP, y: HUD_H + MARGIN + row * GAP }
}

/** Midpoint and orientation of an edge. */
export function edgeMid(edge: Edge): { x: number; y: number; horizontal: boolean } {
  if (edge.kind === 'h') {
    const row = Math.floor(edge.i / N)
    const col = edge.i % N
    const a = dot(col, row)
    return { x: a.x + GAP / 2, y: a.y, horizontal: true }
  }
  const row = edge.i % N
  const col = Math.floor(edge.i / N)
  const a = dot(col, row)
  return { x: a.x, y: a.y + GAP / 2, horizontal: false }
}

/** Nearest unplaced edge within HIT_R of a logical point, or null. */
export function edgeAt(state: DotsState, x: number, y: number): Edge | null {
  let best: Edge | null = null
  let bestD = HIT_R
  state.h.forEach((taken, i) => {
    if (taken) return
    const m = edgeMid({ kind: 'h', i })
    const d = Math.hypot(m.x - x, m.y - y)
    if (d < bestD) { bestD = d; best = { kind: 'h', i } }
  })
  state.v.forEach((taken, i) => {
    if (taken) return
    const m = edgeMid({ kind: 'v', i })
    const d = Math.hypot(m.x - x, m.y - y)
    if (d < bestD) { bestD = d; best = { kind: 'v', i } }
  })
  return best
}

/** Box rectangle by index. */
function boxRect(box: number): { x: number; y: number } {
  return dot(box % N, Math.floor(box / N))
}

/** Draw one frame. */
export function renderDots(ctx: CanvasRenderingContext2D, view: DotsView, paused: boolean): void {
  const { state } = view
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H)
  drawBackground(ctx, LOGICAL_W, LOGICAL_H)

  hudPair(ctx, 10, 21, '你 ', String(state.score.A), 'left', PLAYER_COLOR.A)
  hudPair(ctx, LOGICAL_W - 10, 21, 'AI ', String(state.score.B), 'right', PLAYER_COLOR.B)
  const status = state.finished
    ? (state.score.A === state.score.B ? '平局 · 按 R 再来' : state.score.A > state.score.B ? '你赢了 · 按 R 再来' : 'AI 获胜 · 按 R 再来')
    : view.aiThinking ? 'AI 思考中…' : '你的回合 · 连成格可继续'
  ctx.font = '600 13px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = view.aiThinking ? THEME.gold : state.turn === 'A' ? PLAYER_COLOR.A : PLAYER_COLOR.B
  ctx.fillText(status, LOGICAL_W / 2, 21)

  // Completed boxes.
  for (let b = 0; b < N * N; b += 1) {
    const owner = state.owners[b] ?? null
    if (owner === null) continue
    const { x, y } = boxRect(b)
    ctx.fillStyle = owner === 'A' ? 'rgba(122,162,247,0.28)' : 'rgba(247,118,142,0.28)'
    ctx.fillRect(x + 2, y + 2, GAP - 4, GAP - 4)
    ctx.fillStyle = PLAYER_COLOR[owner]
    ctx.font = 'bold 20px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(owner === 'A' ? '你' : 'AI', x + GAP / 2, y + GAP / 2)
  }
  ctx.textBaseline = 'alphabetic'

  // Placed edges.
  ctx.lineCap = 'round'
  ctx.lineWidth = 4
  const drawEdge = (edge: Edge, color: string, width: number): void => {
    const m = edgeMid(edge)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    if (m.horizontal) { ctx.moveTo(m.x - GAP / 2 + 3, m.y); ctx.lineTo(m.x + GAP / 2 - 3, m.y) }
    else { ctx.moveTo(m.x, m.y - GAP / 2 + 3); ctx.lineTo(m.x, m.y + GAP / 2 - 3) }
    ctx.stroke()
  }
  for (const e of edgeList(state)) {
    const owner = ownerOfEdge(state, e)
    drawEdge(e, owner === null ? THEME.textMuted : PLAYER_COLOR[owner], 4)
  }

  // Hover preview.
  if (view.hover !== null && state.turn === 'A' && !state.finished && !view.aiThinking) {
    glow(ctx, PLAYER_COLOR.A, 10)
    drawEdge(view.hover, PLAYER_COLOR.A, 3)
    noGlow(ctx)
  }

  // Dots on top.
  for (let r = 0; r <= N; r += 1) {
    for (let c = 0; c <= N; c += 1) {
      const { x, y } = dot(c, r)
      ctx.fillStyle = THEME.text
      ctx.beginPath()
      ctx.arc(x, y, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  if (state.finished) {
    const title = state.score.A === state.score.B ? '平局' : state.score.A > state.score.B ? '你赢了！' : 'AI 获胜'
    const color = state.score.A === state.score.B ? THEME.gold : state.score.A > state.score.B ? THEME.good : THEME.bad
    drawOverlay(ctx, LOGICAL_W, LOGICAL_H, title, `${state.score.A} : ${state.score.B} · 按 R 再来一局`, color)
  } else if (paused) {
    drawOverlay(ctx, LOGICAL_W, LOGICAL_H, '已暂停', '面板继续', THEME.text)
  }
}

/** Every placed edge. */
function edgeList(state: DotsState): Edge[] {
  const out: Edge[] = []
  state.h.forEach((taken, i) => { if (taken) out.push({ kind: 'h', i }) })
  state.v.forEach((taken, i) => { if (taken) out.push({ kind: 'v', i }) })
  return out
}

/** The player whose colour an edge is drawn in: the owner of a box it
 * bounds, else null for an edge no completed box touches yet. */
function ownerOfEdge(state: DotsState, edge: Edge): Player | null {
  for (const b of boxesOfEdge(edge)) {
    const owner = state.owners[b] ?? null
    if (owner !== null) return owner
  }
  return null
}