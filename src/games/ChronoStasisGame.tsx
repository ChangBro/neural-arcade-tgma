import { useState, useRef, useCallback, useEffect } from 'react'
import { RotateCcw, ArrowLeft, Clock, Trophy, Target, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useTelegram, type GameResult } from '@/hooks/useTelegram'
import { useSound } from '@/hooks/useSound'

interface ChronoStasisGameProps {
  onBack: () => void
}

type GameState = 'idle' | 'running' | 'stopped'

type Attempt = {
  time: number
  diff: number
  rating: 'perfect' | 'excellent' | 'good' | 'ok' | 'miss'
}

const TARGET_TIME = 1000

// Определение рейтинга по разнице
const getRating = (diff: number): Attempt['rating'] => {
  if (diff <= 10) return 'perfect'
  if (diff <= 30) return 'excellent'
  if (diff <= 50) return 'good'
  if (diff <= 100) return 'ok'
  return 'miss'
}

// Цвет рейтинга
const getRatingColor = (rating: Attempt['rating']) => {
  switch (rating) {
    case 'perfect': return 'text-cyan-400'
    case 'excellent': return 'text-emerald-400'
    case 'good': return 'text-blue-400'
    case 'ok': return 'text-orange-400'
    case 'miss': return 'text-red-400'
  }
}

// Свечение рейтинга
const getRatingGlow = (rating: Attempt['rating']) => {
  switch (rating) {
    case 'perfect': return '#22d3ee'
    case 'excellent': return '#10b981'
    case 'good': return '#3b82f6'
    case 'ok': return '#f97316'
    case 'miss': return '#ef4444'
  }
}

// Текст рейтинга на русском
const getRatingText = (rating: Attempt['rating']) => {
  switch (rating) {
    case 'perfect': return 'ИДЕАЛЬНО'
    case 'excellent': return 'ОТЛИЧНО'
    case 'good': return 'ХОРОШО'
    case 'ok': return 'НОРМАЛЬНО'
    case 'miss': return 'МИМО'
  }
}

export default function ChronoStasisGame({ onBack }: ChronoStasisGameProps) {
  const { hapticImpact, hapticSuccess, hapticError, sendData } = useTelegram()
  const { playSound, soundEnabled, setSoundEnabled, initAudio } = useSound()

  const [gameState, setGameState] = useState<GameState>('idle')
  const [displayTime, setDisplayTime] = useState(0)
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [showGlitch, setShowGlitch] = useState(false)
  const [lastRating, setLastRating] = useState<Attempt['rating'] | null>(null)

  const startTimeRef = useRef<number>(0)
  const animationRef = useRef<number>(0)

  // Обновление дисплея
  const updateDisplay = useCallback(() => {
    if (gameState === 'running') {
      const elapsed = Date.now() - startTimeRef.current
      setDisplayTime(elapsed)
      animationRef.current = requestAnimationFrame(updateDisplay)
    }
  }, [gameState])

  useEffect(() => {
    if (gameState === 'running') {
      animationRef.current = requestAnimationFrame(updateDisplay)
    }
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
    }
  }, [gameState, updateDisplay])

  // Обработка клавиатуры
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault()
        handleClick()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  // Старт таймера
  const handleStart = () => {
    initAudio()
    hapticImpact('medium')
    playSound('click')
    startTimeRef.current = Date.now()
    setGameState('running')
    setDisplayTime(0)
    setLastRating(null)
  }

  // Остановка таймера
  const handleStop = () => {
    const finalTime = Date.now() - startTimeRef.current
    const diff = Math.abs(finalTime - TARGET_TIME)
    const rating = getRating(diff)

    setGameState('stopped')
    setDisplayTime(finalTime)
    setLastRating(rating)
    playSound('stop')

    if (rating === 'perfect' || rating === 'excellent') {
      hapticSuccess()
      playSound('perfect')
      setShowGlitch(true)
      setTimeout(() => setShowGlitch(false), 500)
    } else if (rating === 'miss') {
      hapticError()
      playSound('error')
    } else if (rating === 'good' || rating === 'ok') {
      hapticImpact('light')
      playSound('close')
    }

    setAttempts((prev) => [...prev.slice(-9), { time: finalTime, diff, rating }])
  }

  // Обработка клика
  const handleClick = () => {
    if (gameState === 'idle' || gameState === 'stopped') {
      handleStart()
    } else {
      handleStop()
    }
  }

  // Сброс
  const resetGame = () => {
    hapticImpact('light')
    setGameState('idle')
    setDisplayTime(0)
    setAttempts([])
    setLastRating(null)
  }

  // Форматирование времени
  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const milliseconds = ms % 1000
    return `${seconds}.${milliseconds.toString().padStart(3, '0')}`
  }

  // Лучшая попытка
  const bestAttempt = attempts.length > 0
    ? attempts.reduce((best, curr) => (curr.diff < best.diff ? curr : best))
    : null

  // Процент заполнения
  const fillPercentage = Math.min((displayTime / TARGET_TIME) * 100, 200)

  // Отправка результата
  const handleSendScore = () => {
    if (!bestAttempt) return
    const result: GameResult = {
      game: 'chrono-stasis',
      score: Math.max(0, 1000 - bestAttempt.diff * 10),
      time: bestAttempt.time,
      attempts: attempts.length,
    }
    sendData(result)
  }

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 relative overflow-hidden select-none">
      {/* Фон */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(249,115,22,0.08)_0%,_transparent_50%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(249,115,22,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(249,115,22,0.03)_1px,transparent_1px)] bg-[size:50px_50px]" />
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
            <div className="w-8 h-8 border border-orange-500/30 rotate-45" />
          </div>
        ))}
      </div>

      {/* Glitch эффект */}
      {showGlitch && (
        <div className="absolute inset-0 z-50 pointer-events-none">
          <div className="absolute inset-0 bg-cyan-500/20 animate-pulse" />
          <div className="absolute inset-0 bg-[linear-gradient(transparent_50%,_rgba(0,255,255,0.1)_50%)] bg-[length:100%_4px]" />
        </div>
      )}

      {/* Кнопка назад */}
      <Button
        onClick={onBack}
        variant="ghost"
        className="absolute top-4 left-4 z-20"
        color="orange"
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
        className="absolute top-4 right-4 z-20 p-2 border border-orange-500/40 bg-black/50 text-orange-400 hover:bg-orange-500/20 transition-colors"
      >
        {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
      </button>

      <div className="relative z-10 flex flex-col items-center gap-6 w-full max-w-lg">
        {/* Заголовок */}
        <div className="relative w-full">
          <div className="absolute -inset-1 bg-gradient-to-r from-transparent via-orange-500/20 to-transparent blur-sm" />
          <div className="relative bg-black/80 border border-orange-500/40 p-4">
            <div className="absolute -top-px left-8 right-8 h-px bg-gradient-to-r from-transparent via-orange-400 to-transparent" />
            <div className="absolute -bottom-px left-8 right-8 h-px bg-gradient-to-r from-transparent via-orange-400 to-transparent" />
            <div className="absolute -top-2 -left-2 w-4 h-4 border-l-2 border-t-2 border-orange-400" />
            <div className="absolute -top-2 -right-2 w-4 h-4 border-r-2 border-t-2 border-orange-400" />
            <div className="absolute -bottom-2 -left-2 w-4 h-4 border-l-2 border-b-2 border-orange-400" />
            <div className="absolute -bottom-2 -right-2 w-4 h-4 border-r-2 border-b-2 border-orange-400" />

            <div className="flex items-center justify-center gap-4">
              <Clock className="w-6 h-6 text-orange-400" strokeWidth={1.5} />
              <h1 className="text-2xl font-black tracking-[0.2em] text-orange-400 uppercase">Chrono Stasis</h1>
              <Clock className="w-6 h-6 text-orange-400" strokeWidth={1.5} />
            </div>
            <p className="text-center text-orange-400/50 text-[10px] tracking-[0.3em] uppercase mt-2">
              Останови на 1.000 секунды
            </p>
          </div>
        </div>

        {/* Основная кнопка */}
        <button onClick={handleClick} className="relative w-full focus:outline-none group">
          <div className="absolute -inset-2 bg-orange-500/10 blur-xl group-hover:bg-orange-500/15 transition-all" />

          <div className="relative bg-black/80 border-2 border-orange-500/40 p-8">
            {/* Углы */}
            <div className="absolute -top-3 -left-3 w-8 h-8 border-l-2 border-t-2 border-orange-400" />
            <div className="absolute -top-3 -right-3 w-8 h-8 border-r-2 border-t-2 border-orange-400" />
            <div className="absolute -bottom-3 -left-3 w-8 h-8 border-l-2 border-b-2 border-orange-400" />
            <div className="absolute -bottom-3 -right-3 w-8 h-8 border-r-2 border-b-2 border-orange-400" />

            {/* Индикаторы */}
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 flex items-center gap-2">
              <div className="w-8 h-px bg-orange-400" />
              <div className="w-2 h-2 rotate-45 border border-orange-400 bg-black" />
              <div className="w-8 h-px bg-orange-400" />
            </div>
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-2">
              <div className="w-8 h-px bg-orange-400" />
              <div className="w-2 h-2 rotate-45 border border-orange-400 bg-black" />
              <div className="w-8 h-px bg-orange-400" />
            </div>

            {/* Прогресс-бар */}
            <div className="relative h-4 bg-black/60 border border-orange-500/30 mb-6 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 transition-all duration-75"
                style={{
                  width: `${Math.min(fillPercentage, 100)}%`,
                  background: fillPercentage <= 100
                    ? 'linear-gradient(90deg, rgba(249,115,22,0.6), rgba(34,211,238,0.6))'
                    : 'linear-gradient(90deg, rgba(239,68,68,0.6), rgba(249,115,22,0.6))',
                  boxShadow: fillPercentage <= 100
                    ? '0 0 20px rgba(34,211,238,0.5)'
                    : '0 0 20px rgba(239,68,68,0.5)',
                }}
              />
              {/* Маркер цели */}
              <div className="absolute right-0 top-0 bottom-0 w-1 bg-cyan-400" />
              <div className="absolute -right-6 top-1/2 -translate-y-1/2 text-[8px] text-cyan-400 uppercase tracking-wider">
                1.0s
              </div>
            </div>

            {/* Дисплей времени */}
            <div className="flex flex-col items-center">
              <div
                className={`text-6xl font-mono font-black tabular-nums transition-all ${
                  lastRating ? getRatingColor(lastRating) : 'text-orange-400'
                }`}
                style={
                  lastRating
                    ? { textShadow: `0 0 30px ${getRatingGlow(lastRating)}` }
                    : { textShadow: '0 0 20px rgba(249,115,22,0.5)' }
                }
              >
                {formatTime(displayTime)}
              </div>
              <div className="text-orange-400/50 text-xs uppercase tracking-widest mt-4 h-6">
                {gameState === 'idle' && '[ Нажми чтобы начать ]'}
                {gameState === 'running' && '[ Нажми чтобы остановить ]'}
                {gameState === 'stopped' && lastRating && (
                  <span className={getRatingColor(lastRating)}>
                    {getRatingText(lastRating)}! ({displayTime > TARGET_TIME ? '+' : ''}{displayTime - TARGET_TIME}ms)
                  </span>
                )}
              </div>
            </div>

            {/* Scan lines */}
            <div className="absolute inset-0 bg-[linear-gradient(transparent_50%,_rgba(249,115,22,0.02)_50%)] bg-[length:100%_4px] pointer-events-none" />
          </div>
        </button>

        {/* Статистика */}
        <div className="relative w-full bg-black/60 border border-orange-500/30">
          <div className="absolute -top-px left-4 right-4 h-px bg-gradient-to-r from-transparent via-orange-500/50 to-transparent" />
          <div className="grid grid-cols-2 divide-x divide-orange-500/20">
            <div className="p-4 flex flex-col items-center">
              <div className="flex items-center gap-2 mb-1">
                <Trophy className="w-4 h-4 text-cyan-400" />
                <span className="text-[10px] text-cyan-400/60 uppercase tracking-widest">Лучшее время</span>
              </div>
              <div
                className="text-2xl font-mono font-bold text-cyan-400"
                style={{ textShadow: '0 0 10px rgba(34,211,238,0.5)' }}
              >
                {bestAttempt ? formatTime(bestAttempt.time) : '-.---'}
              </div>
            </div>
            <div className="p-4 flex flex-col items-center">
              <div className="flex items-center gap-2 mb-1">
                <Target className="w-4 h-4 text-orange-400" />
                <span className="text-[10px] text-orange-400/60 uppercase tracking-widest">Попыток</span>
              </div>
              <div
                className="text-2xl font-mono font-bold text-orange-400"
                style={{ textShadow: '0 0 10px rgba(249,115,22,0.5)' }}
              >
                {attempts.length}
              </div>
            </div>
          </div>
        </div>

        {/* История попыток */}
        {attempts.length > 0 && (
          <div className="relative w-full bg-black/40 border border-orange-500/20 p-4">
            <div className="absolute -top-1 -left-1 w-3 h-3 border-l border-t border-orange-400" />
            <div className="absolute -top-1 -right-1 w-3 h-3 border-r border-t border-orange-400" />
            <div className="absolute -bottom-1 -left-1 w-3 h-3 border-l border-b border-orange-400" />
            <div className="absolute -bottom-1 -right-1 w-3 h-3 border-r border-b border-orange-400" />

            <div className="text-[10px] text-orange-400/60 uppercase tracking-widest mb-3 text-center">
              Последние попытки
            </div>
            <div className="flex gap-2 flex-wrap justify-center">
              {attempts.slice(-10).map((attempt, i) => (
                <div
                  key={i}
                  className={`px-3 py-1.5 bg-black/60 border text-sm font-mono ${getRatingColor(attempt.rating)}`}
                  style={{
                    borderColor: getRatingGlow(attempt.rating) + '40',
                    boxShadow: `0 0 10px ${getRatingGlow(attempt.rating)}20`,
                  }}
                >
                  {formatTime(attempt.time)}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Кнопки */}
        <div className="flex gap-3">
          <Button onClick={resetGame} variant="outline" color="orange">
            <RotateCcw className="w-4 h-4 mr-2" />
            Сбросить
          </Button>
          {bestAttempt && (
            <Button onClick={handleSendScore} variant="outline" color="emerald">
              Сохранить
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
