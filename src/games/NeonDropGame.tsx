import { useState, useEffect, useCallback, useRef } from 'react'
import { ArrowLeft, Zap, Target, Play, Heart, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useTelegram, type GameResult } from '@/hooks/useTelegram'
import { useSound } from '@/hooks/useSound'

interface NeonDropGameProps {
  onBack: () => void
}

type GameState = 'idle' | 'playing' | 'gameover'

type Block = {
  id: number
  y: number
  speed: number
  color: string
  glow: string
}

const COLORS = [
  { color: 'from-cyan-400 to-cyan-600', glow: '#22d3ee' },
  { color: 'from-violet-400 to-purple-600', glow: '#8b5cf6' },
  { color: 'from-orange-400 to-red-500', glow: '#f97316' },
  { color: 'from-emerald-400 to-teal-600', glow: '#10b981' },
]

const ZONE_TOP = 75
const ZONE_BOTTOM = 85
const ZONE_CENTER = (ZONE_TOP + ZONE_BOTTOM) / 2

export default function NeonDropGame({ onBack }: NeonDropGameProps) {
  const { hapticImpact, hapticSuccess, hapticError, sendData } = useTelegram()
  const { playSound, soundEnabled, setSoundEnabled, initAudio } = useSound()

  const [gameState, setGameState] = useState<GameState>('idle')
  const [block, setBlock] = useState<Block | null>(null)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [lives, setLives] = useState(3)
  const [level, setLevel] = useState(1)
  const [lastHit, setLastHit] = useState<'perfect' | 'good' | 'miss' | null>(null)
  const [showEffect, setShowEffect] = useState(false)
  const [highScore, setHighScore] = useState(0)

  const gameLoopRef = useRef<number>(0)
  const blockIdRef = useRef(0)
  const gameStateRef = useRef(gameState)
  const scoreRef = useRef(score)

  useEffect(() => {
    gameStateRef.current = gameState
  }, [gameState])

  useEffect(() => {
    scoreRef.current = score
  }, [score])

  // Создание нового блока
  const spawnBlock = useCallback(() => {
    const colorSet = COLORS[Math.floor(Math.random() * COLORS.length)]
    const baseSpeed = 0.3 + level * 0.08
    const speed = baseSpeed + Math.random() * 0.1

    setBlock({
      id: blockIdRef.current++,
      y: -8,
      speed,
      color: colorSet.color,
      glow: colorSet.glow,
    })
  }, [level])

  // Обработка захвата
  const handleCapture = useCallback(() => {
    if (!block || gameState !== 'playing') return

    const blockCenter = block.y + 3

    if (blockCenter >= ZONE_TOP && blockCenter <= ZONE_BOTTOM) {
      const distanceFromCenter = Math.abs(blockCenter - ZONE_CENTER)

      if (distanceFromCenter <= 3) {
        hapticSuccess()
        playSound('perfect')
        setScore((s) => s + 100 * (combo + 1))
        setCombo((c) => c + 1)
        setLastHit('perfect')
        setShowEffect(true)
      } else {
        hapticImpact('light')
        playSound('catch')
        setScore((s) => s + 50 * Math.max(1, combo))
        setCombo((c) => c + 1)
        setLastHit('good')
      }

      if ((scoreRef.current + 50) % 500 < 100) {
        setLevel((l) => Math.min(l + 1, 10))
      }

      setBlock(null)
      setTimeout(() => {
        setShowEffect(false)
        setLastHit(null)
        if (gameStateRef.current === 'playing') spawnBlock()
      }, 300)
    } else {
      hapticError()
      playSound('miss')
      setLastHit('miss')
      setCombo(0)
      setTimeout(() => setLastHit(null), 300)
    }
  }, [block, gameState, combo, spawnBlock, hapticSuccess, hapticImpact, hapticError, playSound])

  // Игровой цикл
  useEffect(() => {
    if (gameState !== 'playing') return

    const loop = () => {
      setBlock((prev) => {
        if (!prev) return prev

        const newY = prev.y + prev.speed

        if (newY > 100) {
          hapticError()
          playSound('miss')
          setLives((l) => {
            const newLives = l - 1
            if (newLives <= 0) {
              setGameState('gameover')
              playSound('gameOver')
              setHighScore((hs) => Math.max(hs, scoreRef.current))
            }
            return newLives
          })
          setCombo(0)
          setLastHit('miss')
          setTimeout(() => {
            setLastHit(null)
            if (gameStateRef.current === 'playing') spawnBlock()
          }, 500)
          return null
        }

        return { ...prev, y: newY }
      })

      gameLoopRef.current = requestAnimationFrame(loop)
    }

    gameLoopRef.current = requestAnimationFrame(loop)

    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current)
    }
  }, [gameState, spawnBlock, hapticError])

  // Обработка клавиатуры
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault()
        if (gameState === 'playing') {
          handleCapture()
        } else if (gameState === 'idle' || gameState === 'gameover') {
          startGame()
        }
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [gameState, handleCapture])

  // Старт игры
  const startGame = () => {
    initAudio()
    hapticImpact('medium')
    playSound('click')
    setGameState('playing')
    setScore(0)
    setCombo(0)
    setLives(3)
    setLevel(1)
    setBlock(null)
    setTimeout(() => spawnBlock(), 500)
  }

  // Отправка результата
  const handleSendScore = () => {
    const result: GameResult = {
      game: 'neon-drop',
      score,
      level,
    }
    sendData(result)
  }

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 relative overflow-hidden select-none">
      {/* Фон */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(139,92,246,0.08)_0%,_transparent_50%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(139,92,246,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(139,92,246,0.03)_1px,transparent_1px)] bg-[size:50px_50px]" />
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute opacity-20 animate-float"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDuration: `${10 + Math.random() * 10}s`,
              animationDelay: `${Math.random() * 5}s`,
            }}
          >
            <div className="w-8 h-8 border border-violet-500/30 rotate-45" />
          </div>
        ))}
      </div>

      {/* Эффект при Perfect */}
      {showEffect && (
        <div className="absolute inset-0 z-30 pointer-events-none">
          <div className="absolute inset-0 bg-cyan-500/10 animate-pulse" />
        </div>
      )}

      {/* Кнопка назад */}
      <Button
        onClick={onBack}
        variant="ghost"
        className="absolute top-4 left-4 z-20"
        color="violet"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        <span className="text-xs uppercase tracking-widest">Назад</span>
      </Button>

      {/* Кнопка звука */}
      <button
        onClick={() => {
          initAudio()
          setSoundEnabled(!soundEnabled)
          playSound('click')
        }}
        className="absolute top-4 right-4 z-20 p-2 border border-violet-500/40 bg-black/50 text-violet-400 hover:bg-violet-500/20 transition-colors"
      >
        {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
      </button>

      <div className="relative z-10 flex flex-col items-center gap-4 w-full max-w-lg">
        {/* Заголовок */}
        <div className="relative w-full">
          <div className="absolute -inset-1 bg-gradient-to-r from-transparent via-violet-500/20 to-transparent blur-sm" />
          <div className="relative bg-black/80 border border-violet-500/40 p-3">
            <div className="absolute -top-px left-8 right-8 h-px bg-gradient-to-r from-transparent via-violet-400 to-transparent" />
            <div className="absolute -bottom-px left-8 right-8 h-px bg-gradient-to-r from-transparent via-violet-400 to-transparent" />
            <div className="absolute -top-2 -left-2 w-4 h-4 border-l-2 border-t-2 border-violet-400" />
            <div className="absolute -top-2 -right-2 w-4 h-4 border-r-2 border-t-2 border-violet-400" />
            <div className="absolute -bottom-2 -left-2 w-4 h-4 border-l-2 border-b-2 border-violet-400" />
            <div className="absolute -bottom-2 -right-2 w-4 h-4 border-r-2 border-b-2 border-violet-400" />

            <div className="flex items-center justify-center gap-3">
              <Zap className="w-5 h-5 text-violet-400" strokeWidth={1.5} />
              <h1 className="text-xl font-black tracking-[0.2em] text-violet-400 uppercase">Neon Drop</h1>
              <Zap className="w-5 h-5 text-violet-400" strokeWidth={1.5} />
            </div>
          </div>
        </div>

        {/* Статистика */}
        <div className="relative w-full bg-black/60 border border-violet-500/30">
          <div className="absolute -top-px left-4 right-4 h-px bg-gradient-to-r from-transparent via-violet-500/50 to-transparent" />
          <div className="grid grid-cols-4 divide-x divide-violet-500/20">
            <div className="p-3 flex flex-col items-center">
              <span className="text-[9px] text-violet-400/60 uppercase tracking-wider">Очки</span>
              <span className="text-lg font-mono font-bold text-violet-400">{score}</span>
            </div>
            <div className="p-3 flex flex-col items-center">
              <span className="text-[9px] text-cyan-400/60 uppercase tracking-wider">Уровень</span>
              <span className="text-lg font-mono font-bold text-cyan-400">{level}</span>
            </div>
            <div className="p-3 flex flex-col items-center">
              <span className="text-[9px] text-orange-400/60 uppercase tracking-wider">Комбо</span>
              <span className={`text-lg font-mono font-bold ${combo > 1 ? 'text-orange-400' : 'text-orange-400/40'}`}>
                x{combo}
              </span>
            </div>
            <div className="p-3 flex flex-col items-center">
              <span className="text-[9px] text-red-400/60 uppercase tracking-wider">Жизни</span>
              <div className="flex gap-1">
                {[...Array(3)].map((_, i) => (
                  <Heart key={i} className={`w-4 h-4 ${i < lives ? 'text-red-400 fill-red-400' : 'text-red-400/30'}`} />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Игровое поле */}
        <div className="relative">
          <div
            className="relative w-72 h-[480px] cursor-pointer bg-black/80 border-2 border-violet-500/40"
            onClick={() => gameState === 'playing' && handleCapture()}
          >
            {/* Углы */}
            <div className="absolute -top-3 -left-3 w-8 h-8 border-l-2 border-t-2 border-violet-400" />
            <div className="absolute -top-3 -right-3 w-8 h-8 border-r-2 border-t-2 border-violet-400" />
            <div className="absolute -bottom-3 -left-3 w-8 h-8 border-l-2 border-b-2 border-violet-400" />
            <div className="absolute -bottom-3 -right-3 w-8 h-8 border-r-2 border-b-2 border-violet-400" />

            {/* Индикаторы */}
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 flex items-center gap-1">
              <div className="w-8 h-px bg-violet-400" />
              <div className="w-2 h-2 rotate-45 border border-violet-400 bg-black" />
              <div className="w-8 h-px bg-violet-400" />
            </div>
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-1">
              <div className="w-8 h-px bg-violet-400" />
              <div className="w-2 h-2 rotate-45 border border-violet-400 bg-black" />
              <div className="w-8 h-px bg-violet-400" />
            </div>

            {/* Scan lines */}
            <div className="absolute inset-0 bg-[linear-gradient(transparent_50%,_rgba(139,92,246,0.02)_50%)] bg-[length:100%_4px]" />

            {/* Сетка */}
            {[...Array(15)].map((_, i) => (
              <div
                key={i}
                className="absolute left-0 right-0 h-px bg-violet-500/10"
                style={{ top: `${(i + 1) * 6.25}%` }}
              />
            ))}
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="absolute top-0 bottom-0 w-px bg-violet-500/10"
                style={{ left: `${(i + 1) * 16.66}%` }}
              />
            ))}

            {/* Зона захвата */}
            <div
              className="absolute left-0 right-0 border-y-2 border-cyan-400"
              style={{ top: `${ZONE_TOP}%`, height: `${ZONE_BOTTOM - ZONE_TOP}%` }}
            >
              <div className="absolute inset-0 bg-cyan-500/15" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-cyan-400/80 text-xs uppercase tracking-widest font-bold">Зона захвата</span>
              </div>
              <div className="absolute left-0 right-0 top-1/2 h-px bg-cyan-400/60" />
              <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-3 h-6 border-l-2 border-y border-cyan-400" />
              <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-3 h-6 border-r-2 border-y border-cyan-400" />
            </div>

            {/* Падающий блок */}
            {block && (
              <div
                className="absolute left-6 right-6 h-[6%] bg-gradient-to-b rounded-sm"
                style={{
                  top: `${block.y}%`,
                  boxShadow: `0 0 15px ${block.glow}, 0 0 30px ${block.glow}50, inset 0 0 10px ${block.glow}30`,
                  clipPath: 'polygon(8% 0%, 92% 0%, 100% 50%, 92% 100%, 8% 100%, 0% 50%)',
                }}
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-b ${block.color} opacity-100`}
                  style={{ clipPath: 'polygon(8% 0%, 92% 0%, 100% 50%, 92% 100%, 8% 100%, 0% 50%)' }}
                />
                <div
                  className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-transparent"
                  style={{ clipPath: 'polygon(8% 0%, 92% 0%, 100% 50%, 92% 100%, 8% 100%, 0% 50%)' }}
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-10 h-0.5 bg-white/50 rounded-full" />
                </div>
              </div>
            )}

            {/* Фидбек */}
            {lastHit && (
              <div
                className="absolute left-0 right-0 flex items-center justify-center pointer-events-none"
                style={{ top: `${ZONE_CENTER - 3}%` }}
              >
                <span
                  className={`text-2xl font-black uppercase tracking-widest animate-ping-custom ${
                    lastHit === 'perfect' ? 'text-cyan-400' : lastHit === 'good' ? 'text-violet-400' : 'text-red-400'
                  }`}
                  style={{
                    textShadow: `0 0 20px ${lastHit === 'perfect' ? '#22d3ee' : lastHit === 'good' ? '#8b5cf6' : '#ef4444'}`,
                  }}
                >
                  {lastHit === 'perfect' ? 'Perfect!' : lastHit === 'good' ? 'Good!' : 'Miss!'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Подсказка */}
        <p className="text-violet-400/50 text-xs uppercase tracking-widest text-center">
          {gameState === 'playing' ? '[ Нажми когда блок в зоне ]' : '[ Нажми чтобы начать ]'}
        </p>

        {/* Оверлей Start / Game Over */}
        {gameState !== 'playing' && (
          <div className="absolute inset-0 flex items-center justify-center z-20 bg-black/80 backdrop-blur-sm">
            <div className="relative p-8 bg-black/90 border border-violet-500/50">
              <div className="absolute -top-2 -left-2 w-6 h-6 border-l-2 border-t-2 border-violet-400" />
              <div className="absolute -top-2 -right-2 w-6 h-6 border-r-2 border-t-2 border-violet-400" />
              <div className="absolute -bottom-2 -left-2 w-6 h-6 border-l-2 border-b-2 border-violet-400" />
              <div className="absolute -bottom-2 -right-2 w-6 h-6 border-r-2 border-b-2 border-violet-400" />
              <div className="absolute -top-px left-8 right-8 h-px bg-gradient-to-r from-transparent via-violet-400 to-transparent" />
              <div className="absolute -bottom-px left-8 right-8 h-px bg-gradient-to-r from-transparent via-violet-400 to-transparent" />

              <div className="flex flex-col items-center text-center">
                {gameState === 'gameover' ? (
                  <>
                    <Target className="w-12 h-12 text-red-400 mb-4" />
                    <h2 className="text-2xl font-black text-white tracking-widest mb-2">СИГНАЛ ПОТЕРЯН</h2>
                    <p className="text-4xl font-black text-violet-400 font-mono mb-2">{score}</p>
                    <p className="text-violet-400/60 text-sm mb-6">Рекорд: {highScore}</p>
                    <div className="flex gap-3">
                      <Button onClick={startGame} color="violet">
                        <Play className="w-5 h-5 mr-2" />
                        Ещё раз
                      </Button>
                      <Button onClick={handleSendScore} variant="outline" color="emerald">
                        Сохранить
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <Zap className="w-12 h-12 text-violet-400 mb-4" />
                    <h2 className="text-2xl font-black text-white tracking-widest mb-4">КАЛИБРОВКА РЕФЛЕКСОВ</h2>
                    <p className="text-violet-400/60 text-sm mb-6 max-w-xs">
                      Лови падающие блоки в зоне захвата. Скорость растёт с каждым уровнем!
                    </p>

                    <Button onClick={startGame} color="violet">
                      <Play className="w-5 h-5 mr-2" />
                      Начать
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
