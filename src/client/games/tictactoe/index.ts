/**
 * Tic-tac-toe game definition: the player is X and moves first by clicking a
 * cell (or pressing 1-9); the perfect minimax AI answers as O after a short
 * delay. R restarts, P pauses, and the record counts wins/draws/losses.
 */
import type { MiniGameDefinition, MiniGameInstance, MiniGameMountOptions } from '../types.ts'
import { chooseAiMove, createBoard, outcome, place, type Board, type Outcome } from './logic.ts'
import { cellAt, cellCenter, LOGICAL_H, LOGICAL_W, renderTicTacToe } from './render.ts'
import { fitCanvas } from '../canvas-fit.ts'
import { focusGameHost, gameHasFocus } from '../focus.ts'
import { createFrameLoop } from '../frame-scheduler.ts'
import { createParticles } from '../theme.ts'

const AI_DELAY_MS = 400

function createTicTacToeGame(host: HTMLElement, options?: MiniGameMountOptions): MiniGameInstance {
  const canvas = document.createElement('canvas')
  canvas.className = 'dmg-game-canvas'
  host.replaceChildren(canvas)
  const fit = fitCanvas(host, canvas, LOGICAL_W, LOGICAL_H)
  if (fit === null) throw new Error('dsh-minigames: tictactoe needs a 2d canvas context')
  const ctx = fit.ctx

  let board: Board = createBoard()
  let over: Outcome = 'playing'
  let hover = -1
  let record = { w: 0, d: 0, l: 0 }
  let running = false
  let aiAt = 0
  let aiRemaining = 0
  let lastScore = -1
  const particles = createParticles()

  const reportScore = (): void => {
    if (over === 'playing') return
    const score = over === 'X' ? 100 : over === 'draw' ? 25 : 1
    if (score === lastScore) return
    lastScore = score
    options?.onScore?.(score)
  }

  const paint = (): void => {
    renderTicTacToe(ctx, { board, outcome: over, hover, record, aiThinking: aiAt > 0 }, false)
  }

  const restart = (): void => {
    aiAt = 0
    aiRemaining = 0
    board = createBoard()
    over = 'playing'
    hover = -1
    lastScore = -1
    loop.markDirty()
  }

  const settle = (): void => {
    over = outcome(board)
    if (over !== 'playing') reportScore()
  }

  const aiMove = (): void => {
    const move = chooseAiMove(board, 'O')
    if (move < 0) { settle(); loop.markDirty(); return }
    place(board, move, 'O')
    const { x, y } = cellCenter(move)
    particles.burst(x, y, '#f7768e', 10, 90)
    settle()
    loop.markDirty()
  }

  const playerMove = (index: number): void => {
    if (!running || over !== 'playing' || aiAt > 0) return
    if (!place(board, index, 'X')) return
    const { x, y } = cellCenter(index)
    particles.burst(x, y, '#7aa2f7', 10, 90)
    settle()
    loop.markDirty()
    if (over === 'playing') {
      aiRemaining = AI_DELAY_MS
      aiAt = performance.now() + AI_DELAY_MS
    }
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
    const index = cellAt(x, y)
    hover = index
    playerMove(index)
  }

  const onMouseMove = (event: MouseEvent): void => {
    const { x, y } = point(event)
    const index = cellAt(x, y)
    if (index !== hover) { hover = index; loop.markDirty() }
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
    } else {
      const m = /^Digit([1-9])$/.exec(event.code)
      if (m !== null) {
        event.preventDefault()
        playerMove(Number(m[1]) - 1)
      }
    }
  }

  const loop = createFrameLoop((f) => {
    if (!running) return
    const now = performance.now()
    if (over === 'playing' && aiAt > 0 && now >= aiAt) {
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
    // Freeze the pending AI reply: keep the remainder and re-arm on resume.
    if (aiAt > 0) aiRemaining = Math.max(0, aiAt - performance.now())
    aiAt = 0
    loop.pause()
    renderTicTacToe(ctx, { board, outcome: over, hover: -1, record, aiThinking: false }, true)
  }
  const resume = (): void => {
    if (running) return
    running = true
    if (over === 'playing' && aiRemaining > 0) aiAt = performance.now() + aiRemaining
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

export const ticTacToeGame: MiniGameDefinition = {
  id: 'tictactoe',
  title: '井字棋',
  icon: '❌',
  description: '三连即胜：你执 X 先手，AI 用极小极大搜索完美应对，最多和它打成平局。',
  controls: ['点击 / 数字键 1-9：落子', 'R：重开', 'P：暂停'],
  create: createTicTacToeGame,
}