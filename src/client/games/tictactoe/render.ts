/**
 * Tic-tac-toe canvas renderer: a 3x3 grid with hand-drawn X / O marks, a
 * hover highlight on the hovered empty cell, the win line struck through,
 * and a W/D/L record HUD. Uses the shared visual kit (../theme.ts).
 */
import { winningLine, type Board, type Outcome } from './logic.ts'
import { THEME, accent, drawBackground, drawOverlay, glow, hudPair, noGlow, roundRectPath } from '../theme.ts'

export const CELL = 72
export const HUD_H = 32
export const PAD = 8
export const BOARD_W = CELL * 3
export const BOARD_H = CELL * 3
export const LOGICAL_W = BOARD_W + PAD * 2
export const LOGICAL_H = HUD_H + BOARD_H + PAD * 2

/** Visual snapshot the glue hands to the renderer. */
export interface TicTacToeView {
  readonly board: Board
  readonly outcome: Outcome
  readonly hover: number
  readonly record: { readonly w: number; readonly d: number; readonly l: number }
  readonly aiThinking: boolean
}

/** Cell index under a logical point, or -1 outside the grid. */
export function cellAt(x: number, y: number): number {
  const cx = Math.floor((x - PAD) / CELL)
  const cy = Math.floor((y - HUD_H - PAD) / CELL)
  if (cx < 0 || cx > 2 || cy < 0 || cy > 2) return -1
  return cy * 3 + cx
}

/** Cell centre in logical coordinates. */
export function cellCenter(index: number): { x: number; y: number } {
  return {
    x: PAD + (index % 3) * CELL + CELL / 2,
    y: HUD_H + PAD + Math.floor(index / 3) * CELL + CELL / 2,
  }
}

function drawX(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r)
  ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r)
  ctx.stroke()
}

function drawO(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.stroke()
}

/** Draw one frame. */
export function renderTicTacToe(ctx: CanvasRenderingContext2D, view: TicTacToeView, paused: boolean): void {
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H)
  drawBackground(ctx, LOGICAL_W, LOGICAL_H)

  hudPair(ctx, 10, 21, '战绩 ', `${view.record.w}胜 ${view.record.d}平 ${view.record.l}负`)
  const turnText = view.aiThinking ? 'AI 思考中…' : view.outcome === 'playing' ? '你执 X · 请落子' : '按 R 再来一局'
  hudPair(ctx, LOGICAL_W - 10, 21, '', turnText, 'right', view.aiThinking ? THEME.gold : THEME.text)

  // Panel behind the grid.
  ctx.fillStyle = THEME.panel
  roundRectPath(ctx, PAD - 4, HUD_H + PAD - 4, BOARD_W + 8, BOARD_H + 8, 10)
  ctx.fill()
  ctx.strokeStyle = THEME.panelEdge
  ctx.lineWidth = 1
  ctx.stroke()

  // Hover highlight on an empty cell.
  if (view.hover >= 0 && view.board[view.hover] === null && view.outcome === 'playing' && !view.aiThinking) {
    const hx = PAD + (view.hover % 3) * CELL
    const hy = HUD_H + PAD + Math.floor(view.hover / 3) * CELL
    ctx.fillStyle = 'rgba(122,162,247,0.14)'
    roundRectPath(ctx, hx + 3, hy + 3, CELL - 6, CELL - 6, 8)
    ctx.fill()
  }

  // Grid lines.
  ctx.strokeStyle = THEME.panelEdge
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let i = 1; i < 3; i += 1) {
    ctx.moveTo(PAD + i * CELL, HUD_H + PAD + 6); ctx.lineTo(PAD + i * CELL, HUD_H + PAD + BOARD_H - 6)
    ctx.moveTo(PAD + 6, HUD_H + PAD + i * CELL); ctx.lineTo(PAD + BOARD_W - 6, HUD_H + PAD + i * CELL)
  }
  ctx.stroke()

  // Marks.
  const line = view.outcome === 'X' || view.outcome === 'O' ? winningLine(view.board, view.outcome) : null
  const dimmed = line !== null
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  for (let i = 0; i < 9; i += 1) {
    const cell = view.board[i]
    if (cell === null) continue
    const { x, y } = cellCenter(i)
    const struck = dimmed && line!.includes(i)
    const color = cell === 'X' ? accent(0) : accent(4)
    ctx.globalAlpha = dimmed && !struck ? 0.35 : 1
    if (struck) glow(ctx, color, 12)
    ctx.strokeStyle = color
    if (cell === 'X') drawX(ctx, x, y, 18)
    else drawO(ctx, x, y, 19)
    noGlow(ctx)
    ctx.globalAlpha = 1
  }

  // Win strike-through.
  if (line !== null && line.length === 3) {
    const a = cellCenter(line[0]!)
    const b = cellCenter(line[2]!)
    glow(ctx, THEME.gold, 14)
    ctx.strokeStyle = THEME.gold
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y)
    ctx.stroke()
    noGlow(ctx)
  }

  if (view.outcome === 'X') {
    drawOverlay(ctx, LOGICAL_W, LOGICAL_H, '你赢了！', '按 R 再来一局', THEME.good)
  } else if (view.outcome === 'O') {
    drawOverlay(ctx, LOGICAL_W, LOGICAL_H, 'AI 获胜', '按 R 再来一局', THEME.bad)
  } else if (view.outcome === 'draw') {
    drawOverlay(ctx, LOGICAL_W, LOGICAL_H, '平局', '按 R 再来一局', THEME.gold)
  } else if (paused) {
    drawOverlay(ctx, LOGICAL_W, LOGICAL_H, '已暂停', '面板继续', THEME.text)
  }
}
