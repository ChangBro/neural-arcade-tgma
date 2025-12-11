// Color Switch - шарик проходит через кольца своего цвета
// Стиль: яркий неон на чёрном фоне

import { useState, useEffect, useCallback, useRef } from 'react'
import { useTelegram } from '@/hooks/useTelegram'

interface ColorSwitchGameProps {
  onBack: () => void
}

// Цвета игры
const COLORS = {
  red: '#ff3b5c',
  yellow: '#ffeb3b',
  green: '#4caf50',
  blue: '#2196f3',
}

const COLOR_NAMES = ['red', 'yellow', 'green', 'blue'] as const
type ColorName = typeof COLOR_NAMES[number]

interface Ring {
  id: number
  y: number
  rotation: number
  speed: number
  segments: ColorName[]
  passed: boolean
}

interface ColorSwitch {
  id: number
  y: number
  color: ColorName
  collected: boolean
}

interface Trail {
  id: number
  x: number
  y: number
  color: string
  size: number
}

interface Particle {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  color: string
  life: number
}

export default function ColorSwitchGame({ onBack }: ColorSwitchGameProps) {
  const { hapticImpact, hapticSuccess, hapticError, sendData } = useTelegram()

  // Игровые параметры
  const GRAVITY = 0.4
  const JUMP_FORCE = -8
  const BALL_RADIUS = 12
  const RING_RADIUS = 50
  const RING_THICKNESS = 12

  // Состояние игры
  const [gameStarted, setGameStarted] = useState(false)
  const [gameOver, setGameOver] = useState(false)
  const [score, setScore] = useState(0)
  const [bestScore, setBestScore] = useState(0)

  // Физика шарика
  const [ballY, setBallY] = useState(300)
  const [ballColor, setBallColor] = useState<ColorName>('red')

  // Используем ref для velocity чтобы избежать проблем с замыканием
  const ballVelocityRef = useRef(0)

  // Игровые объекты
  const [rings, setRings] = useState<Ring[]>([])
  const [colorSwitches, setColorSwitches] = useState<ColorSwitch[]>([])
  const [trails, setTrails] = useState<Trail[]>([])
  const [particles, setParticles] = useState<Particle[]>([])

  // Камера (смещение по Y)
  const [cameraY, setCameraY] = useState(0)

  // Refs
  const gameLoopRef = useRef<number | null>(null)
  const trailIdRef = useRef(0)
  const particleIdRef = useRef(0)

  // Загрузка лучшего результата
  useEffect(() => {
    const saved = localStorage.getItem('colorswitch_best')
    if (saved) setBestScore(parseInt(saved))
  }, [])

  // Создание кольца
  const createRing = (y: number): Ring => {
    const segments: ColorName[] = [...COLOR_NAMES]
    // Случайно вращаем массив
    const shift = Math.floor(Math.random() * 4)
    for (let i = 0; i < shift; i++) {
      segments.push(segments.shift()!)
    }

    return {
      id: Date.now() + Math.random(),
      y,
      rotation: Math.random() * 360,
      speed: 1 + Math.random() * 1.5,
      segments,
      passed: false,
    }
  }

  // Создание переключателя цвета
  const createColorSwitch = (y: number, excludeColor: ColorName): ColorSwitch => {
    let newColor: ColorName
    do {
      newColor = COLOR_NAMES[Math.floor(Math.random() * COLOR_NAMES.length)]
    } while (newColor === excludeColor)

    return {
      id: Date.now() + Math.random(),
      y,
      color: newColor,
      collected: false,
    }
  }

  // Инициализация игры
  const initGame = useCallback(() => {
    setBallY(300)
    ballVelocityRef.current = 0
    setBallColor('red')
    setScore(0)
    setGameOver(false)
    setGameStarted(false)
    setCameraY(0)
    setTrails([])
    setParticles([])

    // Создаем начальные кольца и переключатели
    const initialRings: Ring[] = []
    const initialSwitches: ColorSwitch[] = []

    for (let i = 0; i < 5; i++) {
      initialRings.push(createRing(200 - i * 150))
      if (i > 0) {
        initialSwitches.push(createColorSwitch(200 - i * 150 + 75, 'red'))
      }
    }

    setRings(initialRings)
    setColorSwitches(initialSwitches)
    hapticImpact('medium')
  }, [hapticImpact])

  // Прыжок
  const jump = useCallback(() => {
    if (gameOver) return

    if (!gameStarted) {
      setGameStarted(true)
    }

    ballVelocityRef.current = JUMP_FORCE
    hapticImpact('light')
  }, [gameOver, gameStarted, hapticImpact])

  // Создание частиц при прохождении кольца
  const createPassParticles = (x: number, y: number, color: string) => {
    const newParticles: Particle[] = []
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2
      newParticles.push({
        id: particleIdRef.current++,
        x,
        y,
        vx: Math.cos(angle) * 3,
        vy: Math.sin(angle) * 3,
        color,
        life: 1,
      })
    }
    setParticles(prev => [...prev, ...newParticles])
  }

  // Игровой цикл
  useEffect(() => {
    if (!gameStarted || gameOver) return

    const gameLoop = () => {
      // Обновление скорости
      ballVelocityRef.current += GRAVITY

      // Обновление позиции шарика
      setBallY(prev => {
        const newY = prev + ballVelocityRef.current

        // Проверка падения вниз
        if (newY > cameraY + 400) {
          setGameOver(true)
          hapticError()
          return prev
        }

        return newY
      })

      // Обновление камеры (следует за шариком)
      setCameraY(prev => {
        const targetY = ballY - 300
        if (targetY < prev) {
          return targetY
        }
        return prev
      })

      // Добавление trail
      setTrails(prev => {
        const newTrail: Trail = {
          id: trailIdRef.current++,
          x: 187.5, // центр экрана (375/2)
          y: ballY,
          color: COLORS[ballColor],
          size: BALL_RADIUS,
        }
        return [...prev.slice(-10), newTrail]
      })

      // Обновление trails
      setTrails(prev =>
        prev.map(t => ({ ...t, size: t.size * 0.9 })).filter(t => t.size > 1)
      )

      // Обновление частиц
      setParticles(prev =>
        prev
          .map(p => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            life: p.life - 0.05,
          }))
          .filter(p => p.life > 0)
      )

      // Вращение колец
      setRings(prev =>
        prev.map(ring => ({
          ...ring,
          rotation: ring.rotation + ring.speed,
        }))
      )

      // Проверка столкновений с кольцами
      setRings(prev => {
        const ballScreenY = ballY - cameraY
        const centerX = 187.5

        return prev.map(ring => {
          if (ring.passed) return ring

          const ringScreenY = ring.y - cameraY
          const distanceY = Math.abs(ballScreenY - ringScreenY)

          // Шарик проходит через кольцо
          if (distanceY < BALL_RADIUS + 5) {
            // Определяем в какой сегмент попадает шарик
            const ballAngle = (ring.rotation + 90) % 360
            const segmentIndex = Math.floor(((ballAngle + 360) % 360) / 90)
            const hitColor = ring.segments[segmentIndex]

            if (hitColor !== ballColor) {
              // Неправильный цвет - game over
              setGameOver(true)
              hapticError()
              return ring
            }
          }

          // Шарик прошёл кольцо
          if (ballY < ring.y - RING_RADIUS && !ring.passed) {
            hapticSuccess()
            setScore(s => {
              const newScore = s + 1
              if (newScore > bestScore) {
                setBestScore(newScore)
                localStorage.setItem('colorswitch_best', newScore.toString())
              }
              return newScore
            })
            createPassParticles(centerX, ring.y - cameraY, COLORS[ballColor])
            return { ...ring, passed: true }
          }

          return ring
        })
      })

      // Проверка сбора переключателей цвета
      setColorSwitches(prev =>
        prev.map(sw => {
          if (sw.collected) return sw

          const distanceY = Math.abs(ballY - sw.y)
          if (distanceY < BALL_RADIUS + 10) {
            setBallColor(sw.color)
            hapticImpact('medium')
            return { ...sw, collected: true }
          }

          return sw
        })
      )

      // Генерация новых колец
      setRings(prev => {
        const topRing = prev.reduce((top, ring) => (ring.y < top.y ? ring : top), prev[0])

        if (topRing && ballY < topRing.y + 300) {
          const newRing = createRing(topRing.y - 150)
          return [...prev.filter(r => r.y < cameraY + 500), newRing]
        }

        return prev.filter(r => r.y < cameraY + 500)
      })

      // Генерация новых переключателей
      setColorSwitches(prev => {
        const topSwitch = prev.length > 0
          ? prev.reduce((top, sw) => (sw.y < top.y ? sw : top), prev[0])
          : null

        if (!topSwitch || ballY < topSwitch.y + 200) {
          const newSwitch = createColorSwitch(
            (topSwitch?.y || ballY) - 150 + 75,
            ballColor
          )
          return [...prev.filter(sw => sw.y < cameraY + 500), newSwitch]
        }

        return prev.filter(sw => sw.y < cameraY + 500)
      })

      gameLoopRef.current = requestAnimationFrame(gameLoop)
    }

    gameLoopRef.current = requestAnimationFrame(gameLoop)

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current)
      }
    }
  }, [gameStarted, gameOver, ballY, cameraY, ballColor, bestScore, hapticError, hapticSuccess, hapticImpact])

  // Инициализация при монтировании
  useEffect(() => {
    initGame()
  }, [initGame])

  // Отправка результата
  const submitScore = () => {
    sendData({
      game: 'color-switch',
      score,
    })
  }

  return (
    <div
      className="min-h-screen bg-black flex flex-col items-center justify-center relative overflow-hidden select-none"
      onClick={jump}
      onTouchStart={(e) => {
        e.preventDefault()
        jump()
      }}
    >
      {/* Фоновые градиенты */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-1/4 w-64 h-64 bg-red-500/10 blur-3xl rounded-full" />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-blue-500/10 blur-3xl rounded-full" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-yellow-500/5 blur-3xl rounded-full" />
      </div>

      {/* Игровое поле */}
      <div className="relative w-full max-w-sm h-screen overflow-hidden">
        {/* Trails */}
        {trails.map(trail => (
          <div
            key={trail.id}
            className="absolute rounded-full transition-all"
            style={{
              left: trail.x - trail.size / 2,
              top: trail.y - cameraY - trail.size / 2,
              width: trail.size,
              height: trail.size,
              backgroundColor: trail.color,
              opacity: trail.size / BALL_RADIUS * 0.5,
            }}
          />
        ))}

        {/* Частицы */}
        {particles.map(particle => (
          <div
            key={particle.id}
            className="absolute rounded-full"
            style={{
              left: particle.x,
              top: particle.y,
              width: 6,
              height: 6,
              backgroundColor: particle.color,
              opacity: particle.life,
              boxShadow: `0 0 10px ${particle.color}`,
            }}
          />
        ))}

        {/* Кольца */}
        {rings.map(ring => (
          <div
            key={ring.id}
            className="absolute"
            style={{
              left: '50%',
              top: ring.y - cameraY,
              transform: `translate(-50%, -50%) rotate(${ring.rotation}deg)`,
            }}
          >
            {/* Кольцо из 4 сегментов */}
            <svg width={RING_RADIUS * 2 + 20} height={RING_RADIUS * 2 + 20} viewBox="0 0 120 120">
              {ring.segments.map((color, i) => {
                const startAngle = i * 90
                const endAngle = (i + 1) * 90
                const startRad = (startAngle - 90) * Math.PI / 180
                const endRad = (endAngle - 90) * Math.PI / 180

                const x1 = 60 + RING_RADIUS * Math.cos(startRad)
                const y1 = 60 + RING_RADIUS * Math.sin(startRad)
                const x2 = 60 + RING_RADIUS * Math.cos(endRad)
                const y2 = 60 + RING_RADIUS * Math.sin(endRad)

                return (
                  <path
                    key={i}
                    d={`M ${x1} ${y1} A ${RING_RADIUS} ${RING_RADIUS} 0 0 1 ${x2} ${y2}`}
                    fill="none"
                    stroke={COLORS[color]}
                    strokeWidth={RING_THICKNESS}
                    strokeLinecap="round"
                    style={{
                      filter: `drop-shadow(0 0 8px ${COLORS[color]})`,
                    }}
                  />
                )
              })}
            </svg>
          </div>
        ))}

        {/* Переключатели цвета */}
        {colorSwitches.filter(sw => !sw.collected).map(sw => (
          <div
            key={sw.id}
            className="absolute animate-pulse"
            style={{
              left: '50%',
              top: sw.y - cameraY,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div
              className="w-8 h-8 rounded-full border-4 border-white"
              style={{
                backgroundColor: COLORS[sw.color],
                boxShadow: `0 0 20px ${COLORS[sw.color]}, inset 0 0 10px rgba(255,255,255,0.5)`,
              }}
            />
          </div>
        ))}

        {/* Шарик */}
        <div
          className="absolute transition-colors duration-150"
          style={{
            left: '50%',
            top: ballY - cameraY,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div
            className="rounded-full"
            style={{
              width: BALL_RADIUS * 2,
              height: BALL_RADIUS * 2,
              backgroundColor: COLORS[ballColor],
              boxShadow: `0 0 20px ${COLORS[ballColor]}, 0 0 40px ${COLORS[ballColor]}50`,
            }}
          />
        </div>

        {/* Счёт */}
        <div className="absolute top-8 left-0 right-0 text-center pointer-events-none">
          <div className="text-6xl font-bold text-white/90" style={{ textShadow: '0 0 20px rgba(255,255,255,0.5)' }}>
            {score}
          </div>
          {bestScore > 0 && (
            <div className="text-sm text-white/50">
              Best: {bestScore}
            </div>
          )}
        </div>

        {/* Инструкция старта */}
        {!gameStarted && !gameOver && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center">
              <div className="text-white/60 text-lg mb-2">Tap to jump!</div>
              <div className="text-white/40 text-sm">Pass through your color</div>
            </div>
          </div>
        )}
      </div>

      {/* Game Over */}
      {gameOver && (
        <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center p-6">
            <h2 className="text-4xl font-bold text-white mb-2">Game Over</h2>
            <div className="text-2xl text-white/80 mb-4">Score: {score}</div>
            {score >= bestScore && score > 0 && (
              <div className="text-yellow-400 mb-4 animate-pulse">🏆 New Best!</div>
            )}
            <div className="flex gap-3 justify-center">
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  initGame()
                }}
                className="px-8 py-4 bg-gradient-to-r from-pink-500 to-orange-500 rounded-2xl text-white font-bold text-lg shadow-lg shadow-pink-500/30 active:scale-95 transition-transform"
              >
                Play Again
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  submitScore()
                }}
                className="px-6 py-4 bg-white/10 rounded-2xl text-white font-bold border border-white/20 active:scale-95 transition-transform"
              >
                Submit
              </button>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation()
                onBack()
              }}
              className="mt-4 text-white/50 hover:text-white/80 transition-colors"
            >
              ← Back to Menu
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
