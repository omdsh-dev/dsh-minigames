/**
 * Pig dice canvas renderer: two bank panels, a die with pips that shows the
 * last roll (a 1 flashes red), the current turn's running total, and the
 * next action prompts. Uses the shared visual kit (../theme.ts).
 */
import { HOLD_AT, TARGET, type PigState, type Player } from './logic.ts'
import { THEME, accent, drawBackground, drawOverlay, glow, hudPair, noGlow, roundRectPath } from '../theme.ts'

export const HUD_H = 32
export const W = 320
export const H = 260
export const LOGICAL_W = W
export const LOGICAL_H = HUD_H + H

export const PLAYER_COLOR: Record<Player, string> = { A: accent(0), B: accent(4) }
export const PLAYER_NAME: Record<Player, string> = { A: '你', B: 'AI' }

export const DIE = { x: W / 2 - 34, y: HUD_H + 92, size: 68 }

/** Visual snapshot the glue hands to the renderer. */
export interface PigView {
  readonly state: PigState
  readonly aiThinking: boolean
}

/** Draw a die face with pips. */
function drawDie(ctx: CanvasRenderingContext2D, value: number | null, hot: boolean): void {
  const { x, y, size } = DIE
  ctx.fillStyle = THEME.panel
  if (hot) glow(ctx, THEME.bad, 16)
  roundRectPath(ctx, x, y, size, size, 14)
  ctx.fill()
  noGlow(ctx)
  ctx.strokeStyle = hot ? THEME.bad : THEME.panelEdge
  ctx.lineWidth = 2
  ctx.stroke()
  if (value === null) {
    ctx.fillStyle = THEME.textMuted
    ctx.font = '600 13px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('掷骰', x + size / 2, y + size / 2)
    ctx.textBaseline = 'alphabetic'
    return
  }
  const p = size / 4
  const cx = x + size / 2
  const cy = y + size / 2
  const at: Record<number, [number, number][]> = {
    1: [[cx, cy]],
    2: [[cx - p, cy - p], [cx + p, cy + p]],
    3: [[cx - p, cy - p], [cx, cy], [cx + p, cy + p]],
    4: [[cx - p, cy - p], [cx + p, cy - p], [cx - p, cy + p], [cx + p, cy + p]],
    5: [[cx - p, cy - p], [cx + p, cy - p], [cx, cy], [cx - p, cy + p], [cx + p, cy + p]],
    6: [[cx - p, cy - p], [cx + p, cy - p], [cx - p, cy], [cx + p, cy], [cx - p, cy + p], [cx + p, cy + p]],
  }
  ctx.fillStyle = hot ? THEME.bad : THEME.text
  for (const [px, py] of at[value] ?? []) {
    ctx.beginPath()
    ctx.arc(px, py, 6, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** One player's bank panel. */
function drawBank(ctx: CanvasRenderingContext2D, player: Player, state: PigState, active: boolean): void {
  const x = player === 'A' ? 14 : W - 14 - 108
  const y = HUD_H + 18
  ctx.fillStyle = active ? THEME.panel : 'rgba(30,30,42,0.55)'
  roundRectPath(ctx, x, y, 108, 54, 10)
  ctx.fill()
  ctx.strokeStyle = active ? PLAYER_COLOR[player] : THEME.panelEdge
  ctx.lineWidth = active ? 2 : 1
  ctx.stroke()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = '600 13px system-ui, sans-serif'
  ctx.fillStyle = active ? PLAYER_COLOR[player] : THEME.textMuted
  ctx.fillText(PLAYER_NAME[player], x + 10, y + 17)
  ctx.font = 'bold 22px system-ui, sans-serif'
  ctx.fillStyle = THEME.text
  ctx.textAlign = 'right'
  ctx.fillText(String(state.bank[player]), x + 98, y + 36)
  ctx.textBaseline = 'alphabetic'
}

/** Draw one frame. */
export function renderPig(ctx: CanvasRenderingContext2D, view: PigView, paused: boolean): void {
  const { state } = view
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H)
  drawBackground(ctx, LOGICAL_W, LOGICAL_H)

  hudPair(ctx, 10, 21, '目标 ', String(TARGET))
  const status = state.finished
    ? (state.winner === 'A' ? '你赢了！' : 'AI 获胜')
    : view.aiThinking ? 'AI 思考中…'
    : state.turn === 'A' ? (state.turnTotal > 0 ? '掷骰还是存入？' : '你的回合 · 掷骰')
    : 'AI 回合'
  hudPair(ctx, LOGICAL_W - 10, 21, '', status, 'right', state.finished ? THEME.gold : state.turn === 'A' ? PLAYER_COLOR.A : PLAYER_COLOR.B)

  drawBank(ctx, 'A', state, !state.finished && state.turn === 'A')
  drawBank(ctx, 'B', state, !state.finished && state.turn === 'B')

  drawDie(ctx, state.lastRoll, state.lastRoll === 1 && !state.finished)

  // Turn total under the die, in the active player's colour.
  ctx.textAlign = 'center'
  ctx.font = 'bold 20px system-ui, sans-serif'
  ctx.fillStyle = state.turn === 'A' ? PLAYER_COLOR.A : PLAYER_COLOR.B
  ctx.fillText(`本轮 ${state.turnTotal}`, W / 2, DIE.y + DIE.size + 30)

  // Progress bars toward TARGET.
  for (const player of ['A', 'B'] as const) {
    const x = player === 'A' ? 14 : W - 14 - 108
    const y = HUD_H + 18 + 60
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    roundRectPath(ctx, x, y, 108, 4, 2)
    ctx.fill()
    ctx.fillStyle = PLAYER_COLOR[player]
    roundRectPath(ctx, x, y, Math.max(2, 108 * Math.min(1, state.bank[player] / TARGET)), 4, 2)
    ctx.fill()
  }

  // Prompts.
  ctx.font = '600 13px system-ui, sans-serif'
  ctx.fillStyle = THEME.textMuted
  ctx.textAlign = 'center'
  if (!state.finished && state.turn === 'A') {
    ctx.fillText(state.turnTotal > 0 ? '空格 / 点击：掷骰    H：存入' : '空格 / 点击：掷骰', W / 2, HUD_H + H - 30)
  } else {
    ctx.fillText(`AI 策略：满 ${HOLD_AT} 分存入`, W / 2, HUD_H + H - 30)
  }

  if (state.finished) {
    const title = state.winner === 'A' ? '你赢了！' : 'AI 获胜'
    drawOverlay(ctx, LOGICAL_W, LOGICAL_H, title, `${state.bank.A} : ${state.bank.B} · 按 R 再来一局`, state.winner === 'A' ? THEME.good : THEME.bad)
  } else if (paused) {
    drawOverlay(ctx, LOGICAL_W, LOGICAL_H, '已暂停', '面板继续', THEME.text)
  }
}