import { type FC, useState, useEffect, useCallback } from 'react'
import { useTelegram } from '@/hooks/useTelegram'

interface SlidingPuzzleGameProps {
  onBack: () => void
}

type GameState = 'menu' | 'playing' | 'victory'

// Размеры сетки
const GRID_SIZES = [3, 4, 5] // 3x3, 4x4, 5x5

/**
 * Sliding Puzzle — Пятнашки
 * Собери числа по порядку
 */
export const SlidingPuzzleGame: FC<SlidingPuzzleGameProps> = ({ onBack }) => {
  const [gameState, setGameState] = useState<GameState>('menu')
  const [gridSize, setGridSize] = useState(3)
  const [tiles, setTiles] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  const [time, setTime] = useState(0)
  const [bestTimes, setBestTimes] = useState<Record<number, number>>({})

  const { hapticImpact, hapticSuccess, hapticError } = useTelegram()

  // Загрузка лучших времён
  useEffect(() => {
    const saved = localStorage.getItem('slidingpuzzle_best')
    if (saved) setBestTimes(JSON.parse(saved))
  }, [])

  // Таймер
  useEffect(() => {
    if (gameState !== 'playing') return

    const interval = setInterval(() => {
      setTime(t => t + 1)
    }, 1000)

    return () => clearInterval(interval)
  }, [gameState])

  // Проверка решения
  const isSolved = useCallback((board: number[]) => {
    for (let i = 0; i < board.length - 1; i++) {
      if (board[i] !== i + 1) return false
    }
    return board[board.length - 1] === 0
  }, [])

  // Проверка решаемости пазла
  const isSolvable = useCallback((board: number[], size: number) => {
    let inversions = 0
    const filtered = board.filter(n => n !== 0)

    for (let i = 0; i < filtered.length; i++) {
      for (let j = i + 1; j < filtered.length; j++) {
        if (filtered[i] > filtered[j]) inversions++
      }
    }

    if (size % 2 === 1) {
      // Нечётная сетка: количество инверсий должно быть чётным
      return inversions % 2 === 0
    } else {
      // Чётная сетка: инверсии + ряд пустой клетки (снизу) должны быть нечётными
      const emptyRow = Math.floor(board.indexOf(0) / size)
      const emptyRowFromBottom = size - emptyRow
      return (inversions + emptyRowFromBottom) % 2 === 1
    }
  }, [])

  // Генерация перемешанного пазла
  const generatePuzzle = useCallback((size: number) => {
    const total = size * size
    let board: number[]

    do {
      // Создаём массив [1, 2, ..., n-1, 0]
      board = Array.from({ length: total }, (_, i) => (i + 1) % total)

      // Fisher-Yates shuffle
      for (let i = board.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[board[i], board[j]] = [board[j], board[i]]
      }
    } while (!isSolvable(board, size) || isSolved(board))

    return board
  }, [isSolvable, isSolved])

  // Старт игры
  const startGame = (size: number) => {
    hapticImpact('medium')
    setGridSize(size)
    setTiles(generatePuzzle(size))
    setMoves(0)
    setTime(0)
    setGameState('playing')
  }

  // Клик по плитке
  const handleTileClick = (index: number) => {
    if (gameState !== 'playing') return

    const emptyIndex = tiles.indexOf(0)
    const row = Math.floor(index / gridSize)
    const col = index % gridSize
    const emptyRow = Math.floor(emptyIndex / gridSize)
    const emptyCol = emptyIndex % gridSize

    // Проверяем соседство
    const isAdjacent =
      (Math.abs(row - emptyRow) === 1 && col === emptyCol) ||
      (Math.abs(col - emptyCol) === 1 && row === emptyRow)

    if (!isAdjacent) {
      hapticError()
      return
    }

    hapticImpact('light')

    // Меняем местами
    const newTiles = [...tiles]
    ;[newTiles[index], newTiles[emptyIndex]] = [newTiles[emptyIndex], newTiles[index]]
    setTiles(newTiles)
    setMoves(m => m + 1)

    // Проверка победы
    if (isSolved(newTiles)) {
      hapticSuccess()
      setGameState('victory')

      // Сохраняем лучшее время
      const currentBest = bestTimes[gridSize]
      if (!currentBest || time < currentBest) {
        const newBest = { ...bestTimes, [gridSize]: time }
        setBestTimes(newBest)
        localStorage.setItem('slidingpuzzle_best', JSON.stringify(newBest))
      }
    }
  }

  // Форматирование времени
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Размер плитки в зависимости от сетки
  const getTileSize = () => {
    switch (gridSize) {
      case 3: return 'w-20 h-20 text-2xl'
      case 4: return 'w-16 h-16 text-xl'
      case 5: return 'w-12 h-12 text-lg'
      default: return 'w-16 h-16 text-xl'
    }
  }

  return (
    <div className="min-h-screen bg-black p-4 flex flex-col">
      {/* Шапка */}
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => {
            hapticImpact('light')
            if (gameState === 'menu' || gameState === 'victory') {
              onBack()
            } else {
              setGameState('menu')
            }
          }}
          className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-500/50
                     flex items-center justify-center text-amber-400"
        >
          ←
        </button>
        <h1 className="text-xl font-cyber font-bold text-amber-400 tracking-wider">
          SLIDING PUZZLE
        </h1>
        <div className="w-10" />
      </div>

      {/* Меню */}
      {gameState === 'menu' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="text-6xl mb-4">🧩</div>

          <div className="text-center mb-4">
            <p className="text-amber-400/60 text-sm font-mono mb-2">
              СОБЕРИ ЧИСЛА ПО ПОРЯДКУ
            </p>
            <p className="text-amber-400/40 text-xs font-mono">
              Двигай плитки к пустой клетке
            </p>
          </div>

          <div className="text-center mb-4">
            <p className="text-amber-400/80 text-sm font-mono mb-3">
              ВЫБЕРИ СЛОЖНОСТЬ:
            </p>
            <div className="flex gap-3">
              {GRID_SIZES.map(size => (
                <button
                  key={size}
                  onClick={() => startGame(size)}
                  className="px-6 py-3 bg-amber-500/20 border border-amber-500 rounded-lg
                             text-amber-400 font-cyber font-bold tracking-wider
                             hover:bg-amber-500/30 active:scale-95 transition-all"
                >
                  {size}×{size}
                </button>
              ))}
            </div>
          </div>

          {/* Лучшие времена */}
          {Object.keys(bestTimes).length > 0 && (
            <div className="text-center mt-4">
              <p className="text-amber-400/60 text-xs font-mono mb-2">ЛУЧШЕЕ ВРЕМЯ:</p>
              <div className="flex gap-4">
                {GRID_SIZES.map(size => bestTimes[size] && (
                  <div key={size} className="text-amber-400/80 text-xs font-mono">
                    {size}×{size}: {formatTime(bestTimes[size])}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Игра */}
      {gameState === 'playing' && (
        <div className="flex-1 flex flex-col items-center gap-4">
          {/* Статистика */}
          <div className="flex justify-between w-full max-w-xs text-sm font-mono">
            <div className="text-amber-400">
              ⏱️ {formatTime(time)}
            </div>
            <div className="text-cyan-400">
              {gridSize}×{gridSize}
            </div>
            <div className="text-green-400">
              👆 {moves}
            </div>
          </div>

          {/* Игровое поле */}
          <div
            className="grid gap-1 p-2 rounded-lg border-2 border-amber-500/30 bg-black/50"
            style={{ gridTemplateColumns: `repeat(${gridSize}, 1fr)` }}
          >
            {tiles.map((tile, index) => (
              <button
                key={index}
                onClick={() => handleTileClick(index)}
                disabled={tile === 0}
                className={`
                  ${getTileSize()} rounded-lg font-cyber font-bold
                  transition-all duration-150
                  ${tile === 0
                    ? 'bg-gray-900/50 border border-gray-800/50'
                    : `bg-gradient-to-br from-amber-500 to-amber-600
                       border-2 border-amber-400/50 text-white
                       shadow-lg shadow-amber-500/30
                       hover:from-amber-400 hover:to-amber-500
                       active:scale-95`
                  }
                `}
              >
                {tile !== 0 && tile}
              </button>
            ))}
          </div>

          {/* Подсказка */}
          <p className="text-amber-400/40 text-xs font-mono mt-2">
            Цель: 1, 2, 3... и пустая в конце
          </p>

          {/* Кнопка рестарта */}
          <button
            onClick={() => startGame(gridSize)}
            className="mt-4 px-4 py-2 bg-gray-500/20 border border-gray-500 rounded-lg
                       text-gray-400 font-mono text-sm hover:bg-gray-500/30 active:scale-95"
          >
            🔄 Новая игра
          </button>
        </div>
      )}

      {/* Победа */}
      {gameState === 'victory' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="text-6xl mb-4 animate-bounce">🎉</div>

          <h2 className="text-2xl font-cyber font-bold text-green-400">РЕШЕНО!</h2>

          <div className="text-center">
            <div className="text-amber-400 font-mono mb-2">
              Время: <span className="text-yellow-400">{formatTime(time)}</span>
            </div>
            <div className="text-amber-400 font-mono">
              Ходов: <span className="text-cyan-400">{moves}</span>
            </div>
            {time === bestTimes[gridSize] && (
              <div className="text-yellow-400 font-mono text-sm mt-2 animate-pulse">
                🏆 НОВЫЙ РЕКОРД!
              </div>
            )}
          </div>

          <div className="flex gap-4 mt-4">
            <button
              onClick={() => startGame(gridSize)}
              className="px-6 py-2 bg-amber-500/20 border border-amber-500 rounded-lg
                         text-amber-400 font-mono hover:bg-amber-500/30 active:scale-95"
            >
              ЕЩЁ РАЗ
            </button>
            <button
              onClick={() => setGameState('menu')}
              className="px-6 py-2 bg-gray-500/20 border border-gray-500 rounded-lg
                         text-gray-400 font-mono hover:bg-gray-500/30 active:scale-95"
            >
              МЕНЮ
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default SlidingPuzzleGame
