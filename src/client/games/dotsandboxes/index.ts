/**
 * Dots and Boxes game definition: the player (A) clicks an edge on a 4x4 box
 * lattice; completing a box grants another turn, otherwise the greedy AI (B)
 * replies after a short delay. Most boxes wins. R restarts, P pauses.
 */
import type { MiniGameDefinition, MiniGameInstance, MiniGameMountOptions } from '../types.ts'
import { boxesOfEdge, chooseAiEdge, createState, edgeFromKey, isLegal, placeEdge, sides, type DotsState, type Edge, type PlaceResult } from './logic.ts'
import { edgeAt, edgeMid, LOGICAL_H, LOGICAL_W, PLAYER_COLOR, renderDots } from './render.ts'
import { fitCanvas } from '../canvas-fit.ts'
import { focusGameHost, gameHasFocus } from '../focus.ts'
import { createFrameLoop } from '../frame-scheduler.ts'
import { THEME, createParticles } from '../theme.ts'

const AI_DELAY_MS = 450

function createDotsGame(host: HTMLElement, options?: MiniGameMountOptions): MiniGameInstance {
  const canvas = document.createElement('canvas')
  canvas.className = 'dmg-game-canvas'
  host.replaceChildren(canvas)
  const fit = fitCanvas(host, canvas, LOGICAL_W, LOGICAL_H)
  if (fit === null) throw new Error('dsh-minigames: dotsandboxes needs a 2d canvas context')
  const ctx = fit.ctx

  let state: DotsState = createState()
  let hover: Edge | null = null
  let running = false
  let aiAt = 0
  let aiRemaining = 0
  let lastScore = -1
  const particles = createParticles()

  const paint = (): void => {
    renderDots(ctx, { state, hover, aiThinking: aiAt > 0 }, false)
  }

  const reportScore = (): void => {
    if (!state.finished) return
    const score = state.score.A > state.score.B ? 100 + (state.score.A - state.score.B) * 5 : state.score.A === state.score.B ? 25 : 1
    if (score === lastScore) return
    lastScore = score
    options?.onScore?.(score)
  }

  const restart = (): void => {
    state = createState()
    hover = null
    aiAt = 0
    aiRemaining = 0
    lastScore = -1
    loop.markDirty()
  }

  /** Place the edge; a box completion bursts gold at the edge midpoint. */
  const applyEdge = (edge: Edge, player: 'A' | 'B'): PlaceResult => {
    const completed = boxesOfEdge(edge).some(b => state.owners[b] === null && sides(state, b) === 3)
    const result = placeEdge(state, edge)
    const m = edgeMid(edge)
    particles.burst(m.x, m.y, completed ? THEME.gold : PLAYER_COLOR[player], completed ? 14 : 8, completed ? 140 : 80)
    return result
  }

  const aiMove = (): void => {
    // The AI keeps the turn while it completes boxes; step one edge per tick.
    const key = chooseAiEdge(state)
    if (key < 0) return
    const edge = edgeFromKey(state, key)
    if (edge === null) return
    const result = applyEdge(edge, 'B')
    loop.markDirty()
    if (result === 'ok' && !state.finished && state.turn === 'B') aiAt = performance.now() + AI_DELAY_MS
  }

  const playerEdge = (edge: Edge | null): void => {
    if (!running || edge === null || state.finished || state.turn !== 'A' || aiAt > 0) return
    if (!isLegal(state, edge)) return
    applyEdge(edge, 'A')
    loop.markDirty()
    reportScore()
    if (!state.finished && (state.turn as 'A' | 'B') === 'B') aiAt = performance.now() + AI_DELAY_MS
  }

  const point = (event: MouseEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) * LOGICAL_W) / rect.width,
      y: ((event.clientY - rect.top) * LOGICAL_H) / rect.height,
    }
  }

  const onMouseDown = (event: MouseEvent): void => {
    const { x, y } = point(event)
    const edge = edgeAt(state, x, y)
    hover = edge
    playerEdge(edge)
  }

  const onMouseMove = (event: MouseEvent): void => {
    const { x, y } = point(event)
    const edge = state.turn === 'A' && !state.finished ? edgeAt(state, x, y) : null
    if (!sameEdge(edge, hover)) { hover = edge; loop.markDirty() }
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!gameHasFocus(host)) return
    if (event.code === 'KeyR') {
      event.preventDefault()
      restart()
    } else if (event.code === 'KeyP') {
      event.preventDefault()
      if (running) pause()
      else resume()
    }
  }

  const loop = createFrameLoop((f) => {
    if (!running) return
    const now = performance.now()
    if (!state.finished && state.turn === 'B' && aiAt > 0 && now >= aiAt) {
      aiAt = 0
      aiMove()
    }
    if (!f.render && particles.size() === 0) return
    paint()
    particles.tick(ctx, f.dt * 1000)
  }, { mode: 'dirty' })

  const pause = (): void => {
    if (!running) return
    running = false
    if (aiAt > 0) aiRemaining = Math.max(0, aiAt - performance.now())
    aiAt = 0
    loop.pause()
    renderDots(ctx, { state, hover: null, aiThinking: false }, true)
  }
  const resume = (): void => {
    if (running) return
    running = true
    if (!state.finished && state.turn === 'B' && aiRemaining > 0) aiAt = performance.now() + aiRemaining
    aiRemaining = 0
    loop.resume()
    loop.markDirty()
  }

  canvas.addEventListener('mousedown', onMouseDown)
  canvas.addEventListener('mousemove', onMouseMove)
  window.addEventListener('keydown', onKeyDown)
  focusGameHost(host)
  running = true
  loop.start()
  paint()

  return {
    start: resume,
    pause,
    resume,
    destroy: () => {
      running = false
      loop.destroy()
      canvas.removeEventListener('mousedown', onMouseDown)
      canvas.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('keydown', onKeyDown)
      fit.dispose()
    },
  }
}

function sameEdge(a: Edge | null, b: Edge | null): boolean {
  if (a === null || b === null) return a === b
  return a.kind === b.kind && a.i === b.i
}

export const dotsAndBoxesGame: MiniGameDefinition = {
  id: 'dotsandboxes',
  title: '点格棋',
  icon: '⬜',
  description: '在点阵上连线，画满一格即占格并可连走；占格多者胜，AI 会抢先占格、避让三边格。',
  controls: ['点击边：连线', 'R：重开', 'P：暂停'],
  create: createDotsGame,
}