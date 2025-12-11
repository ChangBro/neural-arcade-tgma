// Schulte Matrix - таблица Шульте в хакерском стиле Matrix
// Найди числа от 1 до N по порядку как можно быстрее

import { useState, useEffect, useCallback } from 'react'
import { useTelegram } from '@/hooks/useTelegram'

interface SchulteMatrixGameProps {
  onBack: () => void
}

type GridSize = 4 | 5 | 6 | 7

interface MatrixRain {
  id: number
  x: number
  speed: number
  delay: number
  chars: string[]
}

// Хакерские символы для дождя
const MATRIX_CHARS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEF'.split('')

export default function SchulteMatrixGame({ onBack }: SchulteMatrixGameProps) {
  const { hapticImpact, hapticSuccess, hapticError, sendData } = useTelegram()

  // Состояние игры
  const [gridSize, setGridSize] = useState<GridSize>(5)
  const [numbers, setNumbers] = useState<number[]>([])
  const [nextNumber, setNextNumber] = useState(1)
  const [foundNumbers, setFoundNumbers] = useState<Set<number>>(new Set())
  const [gameStarted, setGameStarted] = useState(false)
  const [gameOver, setGameOver] = useState(false)
  const [showMenu, setShowMenu] = useState(true)
  const [startTime, setStartTime] = useState<number>(0)
  const [elapsedTime, setElapsedTime] = useState(0)
  const [bestTimes, setBestTimes] = useState<Record<GridSize, number | null>>({
    4: null,
    5: null,
    6: null,
    7: null,
  })
  const [lastClickedWrong, setLastClickedWrong] = useState<number | null>(null)
  const [lastClickedRight, setLastClickedRight] = useState<number | null>(null)

  // Матричный дождь
  const [matrixRain, setMatrixRain] = useState<MatrixRain[]>([])

  // Загрузка лучших результатов
  useEffect(() => {
    const loadBestTimes = () => {
      const times: Record<GridSize, number | null> = { 4: null, 5: null, 6: null, 7: null }
      ;([4, 5, 6, 7] as GridSize[]).forEach(size => {
        const saved = localStorage.getItem(`schulte_best_${size}`)
        if (saved) times[size] = parseFloat(saved)
      })
      setBestTimes(times)
    }
    loadBestTimes()
  }, [])

  // Создание матричного дождя
  useEffect(() => {
    const rain: MatrixRain[] = []
    for (let i = 0; i < 20; i++) {
      const chars: string[] = []
      const length = Math.floor(Math.random() * 15) + 5
      for (let j = 0; j < length; j++) {
        chars.push(MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)])
      }
      rain.push({
        id: i,
        x: i * 5 + Math.random() * 2,
        speed: Math.random() * 3 + 2,
        delay: Math.random() * 5,
        chars,
      })
    }
    setMatrixRain(rain)
  }, [])

  // Таймер игры
  useEffect(() => {
    if (!gameStarted || gameOver) return

    const interval = setInterval(() => {
      setElapsedTime((Date.now() - startTime) / 1000)
    }, 50)

    return () => clearInterval(interval)
  }, [gameStarted, gameOver, startTime])

  // Перемешивание массива (Fisher-Yates)
  const shuffleArray = (array: number[]): number[] => {
    const shuffled = [...array]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    return shuffled
  }

  // Инициализация игры
  const initGame = useCallback(() => {
    const totalNumbers = gridSize * gridSize
    const nums = Array.from({ length: totalNumbers }, (_, i) => i + 1)
    setNumbers(shuffleArray(nums))
    setNextNumber(1)
    setFoundNumbers(new Set())
    setGameStarted(false)
    setGameOver(false)
    setShowMenu(false)
    setElapsedTime(0)
    setLastClickedWrong(null)
    setLastClickedRight(null)
    hapticImpact('medium')
  }, [gridSize, hapticImpact])

  // Обработка клика по числу
  const handleNumberClick = useCallback((num: number, _index: number) => {
    if (gameOver || foundNumbers.has(num)) return

    // Первый клик запускает таймер
    if (!gameStarted) {
      setGameStarted(true)
      setStartTime(Date.now())
    }

    if (num === nextNumber) {
      // Правильное число
      hapticSuccess()
      setLastClickedRight(num)
      setLastClickedWrong(null)
      setTimeout(() => setLastClickedRight(null), 300)

      const newFound = new Set(foundNumbers)
      newFound.add(num)
      setFoundNumbers(newFound)
      setNextNumber(prev => prev + 1)

      // Проверка победы
      if (newFound.size === gridSize * gridSize) {
        setGameOver(true)
        const finalTime = (Date.now() - startTime) / 1000

        // Сохранение лучшего времени
        const currentBest = bestTimes[gridSize]
        if (currentBest === null || finalTime < currentBest) {
          localStorage.setItem(`schulte_best_${gridSize}`, finalTime.toFixed(2))
          setBestTimes(prev => ({ ...prev, [gridSize]: finalTime }))
        }
      }
    } else {
      // Неправильное число
      hapticError()
      setLastClickedWrong(num)
      setLastClickedRight(null)
      setTimeout(() => setLastClickedWrong(null), 300)
    }
  }, [gameStarted, gameOver, foundNumbers, nextNumber, gridSize, startTime, bestTimes, hapticSuccess, hapticError])

  // Размер ячейки
  const getCellSize = () => {
    switch (gridSize) {
      case 4: return 'w-16 h-16 text-2xl'
      case 5: return 'w-14 h-14 text-xl'
      case 6: return 'w-11 h-11 text-lg'
      case 7: return 'w-10 h-10 text-base'
    }
  }

  // Форматирование времени
  const formatTime = (time: number): string => {
    return time.toFixed(2) + 's'
  }

  // Отправка результата
  const submitScore = () => {
    sendData({
      game: 'schulte-matrix',
      time: elapsedTime,
      gridSize,
    })
  }

  // Меню выбора размера
  if (showMenu) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 relative overflow-hidden">
        {/* Матричный дождь на фоне */}
        <div className="absolute inset-0 overflow-hidden opacity-30">
          {matrixRain.map(rain => (
            <div
              key={rain.id}
              className="absolute text-green-500 font-mono text-xs whitespace-pre animate-matrix-rain"
              style={{
                left: `${rain.x}%`,
                animationDuration: `${rain.speed}s`,
                animationDelay: `${rain.delay}s`,
              }}
            >
              {rain.chars.map((char, i) => (
                <div
                  key={i}
                  style={{ opacity: 1 - (i / rain.chars.length) * 0.7 }}
                >
                  {char}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Scanlines эффект */}
        <div
          className="absolute inset-0 pointer-events-none opacity-10"
          style={{
            background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.3) 2px, rgba(0,0,0,0.3) 4px)',
          }}
        />

        <div className="relative z-10 text-center">
          {/* Заголовок в стиле терминала */}
          <div className="font-mono mb-6">
            <div className="text-green-500/60 text-xs mb-1">&gt; INITIALIZING NEURAL_TRAINING.exe</div>
            <h1 className="text-4xl font-bold text-green-400 tracking-wider">
              SCHULTE<span className="animate-terminal-blink">_</span>
            </h1>
            <div className="text-green-500/60 text-xs mt-1">[MATRIX EDITION]</div>
          </div>

          <p className="text-green-400/60 mb-6 font-mono text-sm">
            // Выбери уровень сложности:
          </p>

          <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto mb-8">
            {([4, 5, 6, 7] as GridSize[]).map(size => (
              <button
                key={size}
                onClick={() => {
                  setGridSize(size)
                  hapticImpact('light')
                }}
                className={`p-4 rounded border font-mono transition-all ${
                  gridSize === size
                    ? 'border-green-400 bg-green-500/20 shadow-lg shadow-green-500/30 text-green-300'
                    : 'border-green-900 bg-green-950/30 hover:border-green-700 text-green-600'
                }`}
              >
                <div className="text-2xl font-bold">{size}×{size}</div>
                <div className="text-xs opacity-60">
                  {size * size} nums
                  {bestTimes[size] && (
                    <div className="text-green-400">⚡ {formatTime(bestTimes[size]!)}</div>
                  )}
                </div>
              </button>
            ))}
          </div>

          <button
            onClick={initGame}
            className="px-8 py-4 bg-green-600/20 border-2 border-green-500 rounded text-green-400 font-mono font-bold text-lg hover:bg-green-500/30 hover:shadow-lg hover:shadow-green-500/30 transition-all active:scale-95"
          >
            [&gt; EXECUTE]
          </button>

          <button
            onClick={onBack}
            className="block mx-auto mt-4 text-green-600/60 hover:text-green-400 font-mono text-sm transition-colors"
          >
            &lt;-- exit()
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Матричный дождь на фоне */}
      <div className="absolute inset-0 overflow-hidden opacity-20 pointer-events-none">
        {matrixRain.map(rain => (
          <div
            key={rain.id}
            className="absolute text-green-500 font-mono text-xs whitespace-pre animate-matrix-rain"
            style={{
              left: `${rain.x}%`,
              animationDuration: `${rain.speed}s`,
              animationDelay: `${rain.delay}s`,
            }}
          >
            {rain.chars.map((char, i) => (
              <div
                key={i}
                style={{ opacity: 1 - (i / rain.chars.length) * 0.7 }}
              >
                {char}
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Scanlines */}
      <div
        className="absolute inset-0 pointer-events-none opacity-5"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.5) 2px, rgba(0,0,0,0.5) 4px)',
        }}
      />

      {/* Заголовок и информация */}
      <div className="relative z-10 w-full max-w-sm mb-4">
        <div className="flex justify-between items-center font-mono">
          <div>
            <div className="text-green-500/60 text-xs">&gt; SYSTEM.status</div>
            <div className="text-green-400 text-lg">
              TARGET: <span className="text-white font-bold">{nextNumber}</span>
              <span className="text-green-600">/{gridSize * gridSize}</span>
            </div>
          </div>

          <div className="text-right">
            <div className="text-green-500/60 text-xs">&gt; TIME.elapsed</div>
            <div className={`text-2xl font-bold ${gameStarted ? 'text-green-400' : 'text-green-700'}`}>
              {formatTime(elapsedTime)}
            </div>
            {bestTimes[gridSize] && (
              <div className="text-xs text-green-600">
                BEST: {formatTime(bestTimes[gridSize]!)}
              </div>
            )}
          </div>
        </div>

        {!gameStarted && !gameOver && (
          <div className="text-center mt-2 text-green-500/60 font-mono text-xs animate-pulse">
            [ CLICK ANY NUMBER TO START ]
          </div>
        )}
      </div>

      {/* Игровое поле */}
      <div
        className="relative z-10 bg-black/80 backdrop-blur-sm rounded border-2 border-green-900 p-2 shadow-xl shadow-green-900/30"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
          gap: '4px',
        }}
      >
        {numbers.map((num, index) => {
          const isFound = foundNumbers.has(num)
          const isNext = num === nextNumber
          const isWrong = lastClickedWrong === num
          const isRight = lastClickedRight === num

          return (
            <button
              key={index}
              onClick={() => handleNumberClick(num, index)}
              disabled={isFound}
              className={`
                ${getCellSize()}
                rounded font-mono font-bold
                transition-all duration-150
                border
                ${isFound
                  ? 'bg-green-900/30 border-green-900/50 text-green-900/50 cursor-default'
                  : isWrong
                    ? 'bg-red-900/50 border-red-500 text-red-400 animate-glitch-text'
                    : isRight
                      ? 'bg-green-500/30 border-green-400 text-green-300 animate-hack-success'
                      : isNext
                        ? 'bg-green-950/50 border-green-700 text-green-400 hover:border-green-500 hover:bg-green-900/50 hover:shadow-lg hover:shadow-green-500/30'
                        : 'bg-green-950/30 border-green-900 text-green-600 hover:border-green-700 hover:text-green-500'
                }
                active:scale-95
              `}
            >
              {num}
            </button>
          )
        })}
      </div>

      {/* Прогресс */}
      <div className="relative z-10 mt-4 w-full max-w-sm">
        <div className="h-2 bg-green-950 rounded-full overflow-hidden border border-green-900">
          <div
            className="h-full bg-gradient-to-r from-green-600 to-green-400 transition-all duration-300"
            style={{ width: `${(foundNumbers.size / (gridSize * gridSize)) * 100}%` }}
          />
        </div>
        <div className="flex justify-between mt-1 font-mono text-xs text-green-600">
          <span>PROGRESS</span>
          <span>{foundNumbers.size}/{gridSize * gridSize}</span>
        </div>
      </div>

      {/* Кнопки действий */}
      <div className="relative z-10 mt-4 flex gap-3 font-mono">
        <button
          onClick={() => setShowMenu(true)}
          className="px-4 py-2 bg-green-950/50 rounded border border-green-900 text-green-600 text-sm hover:border-green-700 hover:text-green-500 transition-colors"
        >
          [SIZE]
        </button>
        <button
          onClick={initGame}
          className="px-4 py-2 bg-green-950/50 rounded border border-green-900 text-green-600 text-sm hover:border-green-700 hover:text-green-500 transition-colors"
        >
          [RESTART]
        </button>
      </div>

      {/* Победный экран */}
      {gameOver && (
        <div className="absolute inset-0 z-20 bg-black/90 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center p-6 bg-black border-2 border-green-500 rounded font-mono">
            <div className="text-green-500/60 text-xs mb-2">&gt; MISSION_COMPLETE</div>
            <h2 className="text-3xl font-bold text-green-400 mb-2">
              ACCESS GRANTED
            </h2>
            <div className="text-green-500/80 mb-4">
              <div>Time: <span className="text-white font-bold">{formatTime(elapsedTime)}</span></div>
              {bestTimes[gridSize] && elapsedTime <= bestTimes[gridSize]! && (
                <div className="text-yellow-400 animate-pulse">★ NEW RECORD ★</div>
              )}
            </div>
            <div className="flex gap-3 justify-center">
              <button
                onClick={initGame}
                className="px-6 py-3 bg-green-600/20 border-2 border-green-500 rounded text-green-400 font-bold hover:bg-green-500/30 transition-all active:scale-95"
              >
                [RETRY]
              </button>
              <button
                onClick={submitScore}
                className="px-6 py-3 bg-cyan-600/20 border-2 border-cyan-500 rounded text-cyan-400 font-bold hover:bg-cyan-500/30 transition-all active:scale-95"
              >
                [UPLOAD]
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
