/**
 * Pig dice game definition: the player (A) rolls with a click or Space and
 * banks with H; the AI (B) plays its whole turn step by step after a short
 * delay. First to 100 banked points wins. R restarts, P pauses.
 */
import type { MiniGameDefinition, MiniGameInstance, MiniGameMountOptions } from '../types.ts'
import { aiWantsRoll, createState, hold, roll, type PigState, type RollResult } from './logic.ts'
import { DIE, LOGICAL_H, LOGICAL_W, PLAYER_COLOR, renderPig } from './render.ts'
import { fitCanvas } from '../canvas-fit.ts'
import { focusGameHost, gameHasFocus } from '../focus.ts'
import { createFrameLoop } from '../frame-scheduler.ts'
import { createParticles } from '../theme.ts'

const AI_STEP_MS = 500

function createPigGame(host: HTMLElement, options?: MiniGameMountOptions): MiniGameInstance {
  const canvas = document.createElement('canvas')
  canvas.className = 'dmg-game-canvas'
  host.replaceChildren(canvas)
  const fit = fitCanvas(host, canvas, LOGICAL_W, LOGICAL_H)
  if (fit === null) throw new Error('dsh-minigames: pigdice needs a 2d canvas context')
  const ctx = fit.ctx

  let state: PigState = createState()
  let running = false
  let aiAt = 0
  let aiRemaining = 0
  let lastScore = -1
  const particles = createParticles()

  const paint = (): void => {
    renderPig(ctx, { state, aiThinking: aiAt > 0 }, false)
  }

  const reportScore = (): void => {
    if (!state.finished) return
    const score = state.winner === 'A' ? 100 + Math.max(0, state.bank.A - state.bank.B) : 1
    if (score === lastScore) return
    lastScore = score
    options?.onScore?.(score)
  }

  const restart = (): void => {
    state = createState()
    aiAt = 0
    aiRemaining = 0
    lastScore = -1
    loop.markDirty()
  }

/** Common result handling: particles at the die and the AI hand-off. */
  const after = (result: RollResult, player: 'A' | 'B'): void => {
    const cx = DIE.x + DIE.size / 2
    const cy = DIE.y + DIE.size / 2
    if (result === 'pig') particles.burst(cx, cy, '#f7768e', 16, 150)
    else if (result === 'ok') particles.burst(cx, cy, player === 'A' ? PLAYER_COLOR.A : PLAYER_COLOR.B, 8, 70)
    loop.markDirty()
    reportScore()
    if (!state.finished && state.turn === 'B' && aiAt === 0) {
      aiRemaining = AI_STEP_MS
      aiAt = performance.now() + AI_STEP_MS
    }
  }

  const aiStep = (): void => {
    if (state.finished || state.turn !== 'B') return
    const result = aiWantsRoll(state) ? roll(state, 'B') : hold(state, 'B')
    after(result, 'B')
  }

  const playerRoll = (): void => {
    if (!running || state.finished || state.turn !== 'A') return
    after(roll(state, 'A'), 'A')
  }

  const playerHold = (): void => {
    if (!running || state.finished || state.turn !== 'A') return
    after(hold(state, 'A'), 'A')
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
    } else if (event.code === 'Space') {
      event.preventDefault()
      playerRoll()
    } else if (event.code === 'KeyH') {
      event.preventDefault()
      playerHold()
    }
  }

  const loop = createFrameLoop((f) => {
    if (!running) return
    const now = performance.now()
    if (!state.finished && state.turn === 'B' && aiAt > 0 && now >= aiAt) {
      aiAt = 0
      aiStep()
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
    renderPig(ctx, { state, aiThinking: false }, true)
  }
  const resume = (): void => {
    if (running) return
    running = true
    if (!state.finished && state.turn === 'B' && aiRemaining > 0) aiAt = performance.now() + aiRemaining
    aiRemaining = 0
    loop.resume()
    loop.markDirty()
  }

  canvas.addEventListener('mousedown', playerRoll)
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
      canvas.removeEventListener('mousedown', playerRoll)
      window.removeEventListener('keydown', onKeyDown)
      fit.dispose()
    },
  }
}

export const pigDiceGame: MiniGameDefinition = {
  id: 'pigdice',
  title: '骰子猪 Pig',
  icon: '🎲',
  description: '掷骰累积本轮分数，掷到 1 清零换人，存入才落袋；先到 100 胜。AI 满 20 分存入。',
  controls: ['空格 / 点击：掷骰', 'H：存入', 'R：重开', 'P：暂停'],
  create: createPigGame,
}
