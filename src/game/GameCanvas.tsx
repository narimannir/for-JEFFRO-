import { useCallback, useEffect, useRef, useState } from 'react'
import { playSfx } from './sound'

const WORLD_WIDTH = 960
const WORLD_HEIGHT = 540
const GAME_SECONDS = 90

const ITEM_SPAWNS = [
  { x: 390, y: 140 },
  { x: 590, y: 125 },
  { x: 810, y: 170 },
  { x: 165, y: 275 },
  { x: 365, y: 455 },
  { x: 555, y: 460 },
  { x: 675, y: 455 },
  { x: 870, y: 300 },
  { x: 500, y: 260 },
  { x: 255, y: 235 },
]

const COMIC_LINES = [
  'Panel 01 — The artist drew a door.',
  'Panel 02 — The door drew her back.',
  'Panel 03 — A tiny Glitch stole the ending.',
  'Panel 04 — So she packed a snack.',
  'Panel 05 — The snack was not enough.',
  'Panel 06 — She followed the pixels.',
  'Panel 07 — Even the moon cheered.',
  'Panel 08 — The Glitch looked lonely.',
  'Panel 09 — She offered it a pencil.',
  'Panel 10 — And the story finally had a heart.',
]

const OBSTACLES = [
  { x: 28, y: 338, w: 300, h: 128 },
  { x: 704, y: 306, w: 246, h: 214 },
  { x: 18, y: 58, w: 258, h: 158 },
]

type GameStatus = 'playing' | 'paused' | 'won' | 'lost'

type Item = {
  x: number
  y: number
  phase: number
  collected: boolean
}

type Enemy = {
  x: number
  y: number
  phase: number
}

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
}

type Player = {
  x: number
  y: number
  direction: 1 | -1
  moving: boolean
  invincible: number
}

export type GameResult = {
  won: boolean
  timeLeft: number
  collected: number
}

type GameCanvasProps = {
  soundEnabled: boolean
  overlayOpen: boolean
  onToggleSound: () => void
  onExit: () => void
  onFinish: (result: GameResult) => void
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function isBlocked(x: number, y: number) {
  const radius = 12
  return OBSTACLES.some(
    (obstacle) =>
      x + radius > obstacle.x &&
      x - radius < obstacle.x + obstacle.w &&
      y + radius > obstacle.y &&
      y - radius < obstacle.y + obstacle.h,
  )
}

function spawnBurst(particles: Particle[], x: number, y: number, colors: string[], count = 18) {
  for (let index = 0; index < count; index += 1) {
    const angle = (Math.PI * 2 * index) / count + Math.random() * 0.35
    const speed = 45 + Math.random() * 120
    const life = 0.45 + Math.random() * 0.55
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      maxLife: life,
      size: 2 + Math.random() * 4,
      color: colors[index % colors.length],
    })
  }
}

function drawBackground(ctx: CanvasRenderingContext2D, image: HTMLImageElement) {
  ctx.drawImage(image, 0, 0, WORLD_WIDTH, WORLD_HEIGHT)

  const topShade = ctx.createLinearGradient(0, 0, 0, 120)
  topShade.addColorStop(0, 'rgba(10, 9, 28, 0.58)')
  topShade.addColorStop(1, 'rgba(10, 9, 28, 0)')
  ctx.fillStyle = topShade
  ctx.fillRect(0, 0, WORLD_WIDTH, 120)

  const bottomShade = ctx.createLinearGradient(0, WORLD_HEIGHT - 120, 0, WORLD_HEIGHT)
  bottomShade.addColorStop(0, 'rgba(10, 9, 28, 0)')
  bottomShade.addColorStop(1, 'rgba(10, 9, 28, 0.5)')
  ctx.fillStyle = bottomShade
  ctx.fillRect(0, WORLD_HEIGHT - 120, WORLD_WIDTH, 120)
}

function drawItem(ctx: CanvasRenderingContext2D, item: Item, time: number) {
  const bob = Math.sin(time * 3.2 + item.phase) * 4
  const pulse = 0.75 + Math.sin(time * 5 + item.phase) * 0.25

  ctx.save()
  ctx.translate(item.x, item.y + bob)

  ctx.globalAlpha = 0.18 + pulse * 0.12
  ctx.fillStyle = '#8df7ff'
  ctx.beginPath()
  ctx.arc(0, 0, 19 + pulse * 4, 0, Math.PI * 2)
  ctx.fill()

  ctx.globalAlpha = 1
  ctx.shadowColor = '#8df7ff'
  ctx.shadowBlur = 18
  ctx.fillStyle = '#f5ffff'
  ctx.fillRect(-4, -4, 8, 8)
  ctx.shadowBlur = 0

  ctx.strokeStyle = `rgba(255, 111, 216, ${0.65 + pulse * 0.3})`
  ctx.lineWidth = 2
  ctx.strokeRect(-10, -10, 20, 20)

  ctx.fillStyle = '#ff6fd8'
  ctx.fillRect(-13, -2, 3, 3)
  ctx.fillRect(10, -2, 3, 3)
  ctx.fillRect(-2, -13, 3, 3)
  ctx.fillRect(-2, 10, 3, 3)
  ctx.restore()
}

function drawPlayer(ctx: CanvasRenderingContext2D, player: Player, time: number) {
  const bob = player.moving ? Math.sin(time * 14) * 1.5 : Math.sin(time * 3) * 0.6
  const flicker = player.invincible > 0 && Math.floor(time * 14) % 2 === 0

  ctx.save()
  ctx.globalAlpha = flicker ? 0.35 : 1

  ctx.fillStyle = 'rgba(7, 6, 20, 0.36)'
  ctx.beginPath()
  ctx.ellipse(player.x, player.y + 2, 17, 6, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.translate(Math.round(player.x), Math.round(player.y + bob))
  ctx.scale(player.direction, 1)

  // Legs and sneakers
  ctx.fillStyle = '#292644'
  ctx.fillRect(-10, -14, 8, 13)
  ctx.fillRect(2, -14, 8, 13)
  ctx.fillStyle = '#f4f1ff'
  ctx.fillRect(-11, -3, 10, 4)
  ctx.fillRect(2, -3, 10, 4)
  ctx.fillStyle = '#ff6fd8'
  ctx.fillRect(-11, -1, 10, 2)
  ctx.fillRect(2, -1, 10, 2)

  // Hoodie
  ctx.fillStyle = '#d9435f'
  ctx.fillRect(-14, -34, 28, 22)
  ctx.fillStyle = '#f05a72'
  ctx.fillRect(-12, -33, 24, 18)
  ctx.fillStyle = '#a92d4b'
  ctx.fillRect(-14, -18, 28, 5)
  ctx.fillRect(-17, -31, 5, 16)
  ctx.fillRect(12, -31, 5, 16)

  // Neck, face and hair
  ctx.fillStyle = '#f2bf9d'
  ctx.fillRect(-6, -38, 12, 7)
  ctx.fillRect(-9, -47, 18, 13)
  ctx.fillStyle = '#4a2c35'
  ctx.fillRect(-12, -52, 24, 10)
  ctx.fillRect(-12, -47, 5, 14)
  ctx.fillRect(7, -47, 5, 13)
  ctx.fillRect(-8, -50, 7, 4)
  ctx.fillRect(1, -50, 8, 3)

  // Face
  ctx.fillStyle = '#241b2d'
  ctx.fillRect(-5, -42, 2, 3)
  ctx.fillRect(4, -42, 2, 3)
  ctx.fillStyle = '#fff4ec'
  ctx.fillRect(-5, -42, 1, 1)
  ctx.fillRect(4, -42, 1, 1)
  ctx.fillStyle = '#c96f79'
  ctx.fillRect(-1, -37, 4, 1)

  // Sketchbook
  ctx.fillStyle = '#7ce7df'
  ctx.fillRect(8, -28, 10, 13)
  ctx.fillStyle = '#f8fbff'
  ctx.fillRect(9, -27, 8, 10)
  ctx.fillStyle = '#ff6fd8'
  ctx.fillRect(11, -25, 4, 2)
  ctx.fillRect(12, -23, 2, 2)

  ctx.restore()
}

function drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy, time: number) {
  const jitter = Math.sin(time * 9 + enemy.phase) * 2
  const x = Math.round(enemy.x + jitter)
  const y = Math.round(enemy.y + Math.cos(time * 8 + enemy.phase) * 1.5)

  ctx.save()
  ctx.translate(x, y)

  ctx.fillStyle = 'rgba(8, 5, 22, 0.35)'
  ctx.beginPath()
  ctx.ellipse(0, 16, 21, 7, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.globalAlpha = 0.55
  ctx.fillStyle = '#ff4fc8'
  ctx.fillRect(-17, -15, 34, 30)
  ctx.fillStyle = '#58f5ef'
  ctx.fillRect(-13, -11, 30, 26)

  ctx.globalAlpha = 1
  ctx.fillStyle = '#23163f'
  ctx.fillRect(-15, -13, 30, 26)
  ctx.fillStyle = '#38235d'
  ctx.fillRect(-11, -9, 22, 18)

  ctx.fillStyle = '#eafcff'
  ctx.fillRect(-8, -4, 5, 5)
  ctx.fillRect(4, -4, 5, 5)
  ctx.fillStyle = '#ff6fd8'
  ctx.fillRect(-6, -2, 2, 2)
  ctx.fillRect(6, -2, 2, 2)

  ctx.fillStyle = '#8df7ff'
  ctx.fillRect(-19, 8, 5, 3)
  ctx.fillRect(14, -8, 5, 3)
  ctx.restore()
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const particle of particles) {
    ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1)
    ctx.fillStyle = particle.color
    ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size)
  }
  ctx.globalAlpha = 1
}

function drawJoystick(
  ctx: CanvasRenderingContext2D,
  pointer: { active: boolean; startX: number; startY: number; x: number; y: number },
) {
  if (!pointer.active) return

  ctx.save()
  ctx.globalAlpha = 0.55
  ctx.strokeStyle = '#f7f3ff'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(pointer.startX, pointer.startY, 34, 0, Math.PI * 2)
  ctx.stroke()

  const dx = pointer.x - pointer.startX
  const dy = pointer.y - pointer.startY
  const distance = Math.hypot(dx, dy)
  const scale = distance > 26 ? 26 / distance : 1

  ctx.fillStyle = '#ff6fd8'
  ctx.beginPath()
  ctx.arc(pointer.startX + dx * scale, pointer.startY + dy * scale, 13, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export default function GameCanvas({ soundEnabled, overlayOpen, onToggleSound, onExit, onFinish }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const keysRef = useRef(new Set<string>())
  const pointerRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
  })
  const playerRef = useRef<Player>({
    x: 480,
    y: 365,
    direction: 1,
    moving: false,
    invincible: 0,
  })
  const itemsRef = useRef<Item[]>(
    ITEM_SPAWNS.map((spawn, index) => ({ ...spawn, phase: index * 0.73, collected: false })),
  )
  const enemiesRef = useRef<Enemy[]>([
    { x: 500, y: 210, phase: 0 },
    { x: 650, y: 360, phase: 1.8 },
    { x: 470, y: 340, phase: 3.4 },
  ])
  const particlesRef = useRef<Particle[]>([])
  const timeLeftRef = useRef(GAME_SECONDS)
  const collectedRef = useRef(0)
  const finishedRef = useRef(false)
  const statusRef = useRef<GameStatus>('playing')
  const soundRef = useRef(soundEnabled)
  const onFinishRef = useRef(onFinish)
  const lastHudSecondRef = useRef(GAME_SECONDS)
  const hitFlashRef = useRef(0)
  const toastTimerRef = useRef<number | undefined>(undefined)
  const endTimerRef = useRef<number | undefined>(undefined)
  const resumeAfterOverlayRef = useRef(false)

  const [status, setStatus] = useState<GameStatus>('playing')
  const [hud, setHud] = useState({ timeLeft: GAME_SECONDS, collected: 0 })
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    soundRef.current = soundEnabled
  }, [soundEnabled])

  useEffect(() => {
    onFinishRef.current = onFinish
  }, [onFinish])

  const changeStatus = useCallback((nextStatus: GameStatus) => {
    statusRef.current = nextStatus
    setStatus(nextStatus)
  }, [])

  const togglePause = useCallback(() => {
    if (finishedRef.current) return
    const nextStatus = statusRef.current === 'paused' ? 'playing' : 'paused'
    changeStatus(nextStatus)
    playSfx('click', soundRef.current)
  }, [changeStatus])

  useEffect(() => {
    if (overlayOpen && statusRef.current === 'playing') {
      resumeAfterOverlayRef.current = true
      changeStatus('paused')
    } else if (!overlayOpen && resumeAfterOverlayRef.current) {
      resumeAfterOverlayRef.current = false
      if (statusRef.current === 'paused') changeStatus('playing')
    }
  }, [changeStatus, overlayOpen])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault()
      }
      keysRef.current.add(key)
      if (key === 'escape' || key === 'p') togglePause()
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.key.toLowerCase())
    }

    const handleBlur = () => {
      keysRef.current.clear()
      pointerRef.current.active = false
      if (statusRef.current === 'playing') changeStatus('paused')
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [changeStatus, togglePause])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const context = canvas.getContext('2d')
    if (!context) return

    const background = new Image()
    background.src = '/assets/cozy-room.webp'

    const resizeCanvas = () => {
      const bounds = canvas.getBoundingClientRect()
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(bounds.width * pixelRatio))
      canvas.height = Math.max(1, Math.round(bounds.height * pixelRatio))
    }

    resizeCanvas()
    const resizeObserver = new ResizeObserver(resizeCanvas)
    resizeObserver.observe(canvas)

    let animationFrame = 0
    let previousTime = performance.now()

    const finish = (won: boolean) => {
      if (finishedRef.current) return
      finishedRef.current = true
      changeStatus(won ? 'won' : 'lost')
      playSfx(won ? 'win' : 'lose', soundRef.current)
      spawnBurst(
        particlesRef.current,
        playerRef.current.x,
        playerRef.current.y - 20,
        won ? ['#8df7ff', '#ff6fd8', '#ffe38a', '#b8ff9f'] : ['#8df7ff', '#ff6fd8', '#7b6aa8'],
        won ? 46 : 24,
      )
      endTimerRef.current = window.setTimeout(() => {
        onFinishRef.current({
          won,
          timeLeft: Math.max(0, Math.ceil(timeLeftRef.current)),
          collected: collectedRef.current,
        })
      }, 1250)
    }

    const update = (delta: number, elapsed: number) => {
      if (statusRef.current !== 'playing') return

      timeLeftRef.current -= delta
      hitFlashRef.current = Math.max(0, hitFlashRef.current - delta)
      playerRef.current.invincible = Math.max(0, playerRef.current.invincible - delta)

      const seconds = Math.ceil(timeLeftRef.current)
      if (seconds !== lastHudSecondRef.current) {
        lastHudSecondRef.current = seconds
        setHud({ timeLeft: Math.max(0, seconds), collected: collectedRef.current })
      }

      if (timeLeftRef.current <= 0) {
        timeLeftRef.current = 0
        setHud({ timeLeft: 0, collected: collectedRef.current })
        finish(false)
        return
      }

      let moveX = 0
      let moveY = 0
      const keys = keysRef.current

      if (keys.has('a') || keys.has('arrowleft')) moveX -= 1
      if (keys.has('d') || keys.has('arrowright')) moveX += 1
      if (keys.has('w') || keys.has('arrowup')) moveY -= 1
      if (keys.has('s') || keys.has('arrowdown')) moveY += 1

      if (pointerRef.current.active) {
        const pointerX = pointerRef.current.x - pointerRef.current.startX
        const pointerY = pointerRef.current.y - pointerRef.current.startY
        const pointerDistance = Math.hypot(pointerX, pointerY)
        if (pointerDistance > 7) {
          moveX = pointerX / pointerDistance
          moveY = pointerY / pointerDistance
        }
      }

      const moveLength = Math.hypot(moveX, moveY)
      if (moveLength > 0) {
        moveX /= moveLength
        moveY /= moveLength
        if (Math.abs(moveX) > 0.08) playerRef.current.direction = moveX > 0 ? 1 : -1
      }
      playerRef.current.moving = moveLength > 0

      const speed = 205
      const nextX = clamp(playerRef.current.x + moveX * speed * delta, 24, WORLD_WIDTH - 24)
      const nextY = clamp(playerRef.current.y + moveY * speed * delta, 70, WORLD_HEIGHT - 18)

      if (!isBlocked(nextX, playerRef.current.y - 18)) playerRef.current.x = nextX
      if (!isBlocked(playerRef.current.x, nextY - 18)) playerRef.current.y = nextY

      enemiesRef.current[0].x = 500 + Math.sin(elapsed * 0.62) * 185
      enemiesRef.current[0].y = 210 + Math.sin(elapsed * 1.1) * 12
      enemiesRef.current[1].x = 650 + Math.sin(elapsed * 0.75) * 16
      enemiesRef.current[1].y = 365 + Math.sin(elapsed * 0.82 + 1.2) * 92
      enemiesRef.current[2].x = 475 + Math.cos(elapsed * 0.5) * 118
      enemiesRef.current[2].y = 345 + Math.sin(elapsed * 0.5) * 72

      for (const enemy of enemiesRef.current) {
        const distance = Math.hypot(playerRef.current.x - enemy.x, playerRef.current.y - 18 - enemy.y)
        if (distance < 29 && playerRef.current.invincible <= 0) {
          playerRef.current.invincible = 1.25
          hitFlashRef.current = 0.32
          timeLeftRef.current = Math.max(0, timeLeftRef.current - 3)
          playSfx('hit', soundRef.current)
          spawnBurst(particlesRef.current, playerRef.current.x, playerRef.current.y - 20, ['#ff6fd8', '#8df7ff'], 14)
          setToast('Static hit! −3 seconds. Keep going.')
          if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
          toastTimerRef.current = window.setTimeout(() => setToast(null), 1800)
        }
      }

      for (const item of itemsRef.current) {
        if (item.collected) continue
        const distance = Math.hypot(playerRef.current.x - item.x, playerRef.current.y - 18 - item.y)
        if (distance < 28) {
          item.collected = true
          collectedRef.current += 1
          playSfx('collect', soundRef.current)
          spawnBurst(particlesRef.current, item.x, item.y, ['#8df7ff', '#ff6fd8', '#fff3a8', '#b8ff9f'], 22)
          setToast(COMIC_LINES[collectedRef.current - 1])
          setHud({ timeLeft: Math.max(0, Math.ceil(timeLeftRef.current)), collected: collectedRef.current })
          if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
          toastTimerRef.current = window.setTimeout(() => setToast(null), 2300)

          if (collectedRef.current === ITEM_SPAWNS.length) {
            finish(true)
            return
          }
        }
      }

      for (const particle of particlesRef.current) {
        particle.life -= delta
        particle.x += particle.vx * delta
        particle.y += particle.vy * delta
        particle.vy += 45 * delta
        particle.vx *= 0.985
      }
      particlesRef.current = particlesRef.current.filter((particle) => particle.life > 0)
    }

    const draw = (elapsed: number) => {
      context.setTransform(canvas.width / WORLD_WIDTH, 0, 0, canvas.height / WORLD_HEIGHT, 0, 0)
      context.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
      context.imageSmoothingEnabled = false

      if (background.complete && background.naturalWidth > 0) {
        drawBackground(context, background)
      } else {
        context.fillStyle = '#17142e'
        context.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
      }

      for (const item of itemsRef.current) {
        if (!item.collected) drawItem(context, item, elapsed)
      }

      for (const enemy of enemiesRef.current) drawEnemy(context, enemy, elapsed)
      drawPlayer(context, playerRef.current, elapsed)
      drawParticles(context, particlesRef.current)
      drawJoystick(context, pointerRef.current)

      if (hitFlashRef.current > 0) {
        context.fillStyle = `rgba(255, 79, 200, ${hitFlashRef.current * 0.55})`
        context.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
      }
    }

    const loop = (now: number) => {
      const delta = Math.min((now - previousTime) / 1000, 0.05)
      previousTime = now
      const elapsed = now / 1000
      update(delta, elapsed)
      draw(elapsed)
      animationFrame = requestAnimationFrame(loop)
    }

    animationFrame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(animationFrame)
      resizeObserver.disconnect()
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      if (endTimerRef.current) window.clearTimeout(endTimerRef.current)
    }
  }, [changeStatus])

  const updatePointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    pointerRef.current.x = ((event.clientX - bounds.left) / bounds.width) * WORLD_WIDTH
    pointerRef.current.y = ((event.clientY - bounds.top) / bounds.height) * WORLD_HEIGHT
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    updatePointer(event)
    pointerRef.current.active = true
    pointerRef.current.startX = pointerRef.current.x
    pointerRef.current.startY = pointerRef.current.y
    playSfx('click', soundRef.current)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerRef.current.active) return
    event.preventDefault()
    updatePointer(event)
  }

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    pointerRef.current.active = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const minutes = Math.floor(hud.timeLeft / 60)
  const seconds = hud.timeLeft % 60
  const timeLabel = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <section className="game-shell" aria-label="One More Pixel game">
      <div className="game-hud">
        <div className="hud-block">
          <span className="hud-label">Idea pixels</span>
          <strong className="hud-value">
            {String(hud.collected).padStart(2, '0')} <span>/ 10</span>
          </strong>
        </div>

        <div className="hud-progress" aria-hidden="true">
          <div className="hud-progress-fill" style={{ width: `${hud.collected * 10}%` }} />
          {Array.from({ length: 9 }, (_, index) => (
            <i key={index} style={{ left: `${(index + 1) * 10}%` }} />
          ))}
        </div>

        <div className={`hud-block hud-time ${hud.timeLeft <= 15 ? 'is-danger' : ''}`}>
          <span className="hud-label">Until midnight</span>
          <strong className="hud-value">{timeLabel}</strong>
        </div>

        <div className="hud-actions">
          <button className="icon-button" type="button" onClick={onToggleSound} aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}>
            {soundEnabled ? '♪' : '×'}
          </button>
          <button className="icon-button" type="button" onClick={togglePause} aria-label={status === 'paused' ? 'Resume game' : 'Pause game'}>
            {status === 'paused' ? '▶' : 'Ⅱ'}
          </button>
        </div>
      </div>

      <div className="canvas-frame">
        <canvas
          ref={canvasRef}
          className="game-canvas"
          aria-label="Game area. Move with WASD or arrow keys, or drag anywhere on the screen."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />

        {toast && status === 'playing' && (
          <div className="game-toast" role="status">
            <span className="toast-spark">✦</span>
            {toast}
          </div>
        )}

        {status === 'paused' && (
          <div className="game-overlay">
            <div className="overlay-card pause-card">
              <span className="eyebrow">Take a breath</span>
              <h2>PAUSED</h2>
              <p>The pixels can wait. Midnight is paused too.</p>
              <button className="primary-button" type="button" onClick={togglePause}>
                Resume adventure
              </button>
              <button className="text-button" type="button" onClick={onExit}>
                Back to title
              </button>
            </div>
          </div>
        )}

        {(status === 'won' || status === 'lost') && (
          <div className={`game-overlay finish-overlay ${status}`}>
            <div className="overlay-card">
              <span className="eyebrow">{status === 'won' ? 'The page is glowing' : 'The clock struck twelve'}</span>
              <h2>{status === 'won' ? 'STORY RESTORED' : 'ONE MORE TRY?'}</h2>
              <p>
                {status === 'won'
                  ? 'Every lost idea found its way home.'
                  : `${collectedRef.current} of 10 pixels found. The ending is still waiting for you.`}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="game-help">
        <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrow keys to move</span>
        <span className="desktop-help">Collect all 10 pixels. Avoid the static. <kbd>P</kbd> to pause.</span>
        <span className="touch-help">Drag anywhere to move</span>
      </div>
    </section>
  )
}
