import { type FC, useState, useEffect, useCallback, useRef } from 'react'
import { useTelegram } from '@/hooks/useTelegram'

interface FlowConnectGameProps {
  onBack: () => void
}

type GameState = 'menu' | 'playing' | 'win'

// Размер поля
const GRID_SIZE = 6

interface Position {
  x: number
  y: number
}

interface ColorPair {
  color: string
  start: Position
  end: Position
  path: Position[]
}

// Цвета для пар
const COLORS = [
  '#22d3ee', // cyan
  '#f472b6', // pink
  '#fbbf24', // yellow
  '#4ade80', // green
  '#a855f7', // purple
  '#fb923c', // orange
  '#60a5fa', // blue
  '#f87171', // red
]

// Уровни — позиции пар точек
const LEVELS: { pairs: { start: Position; end: Position }[] }[] = [
  // Уровень 1 — 3 пары, простой
  {
    pairs: [
      { start: { x: 0, y: 0 }, end: { x: 2, y: 2 } },
      { start: { x: 3, y: 0 }, end: { x: 5, y: 2 } },
      { start: { x: 1, y: 4 }, end: { x: 4, y: 5 } },
    ],
  },
  // Уровень 2 — 4 пары
  {
    pairs: [
      { start: { x: 0, y: 0 }, end: { x: 5, y: 5 } },
      { start: { x: 5, y: 0 }, end: { x: 0, y: 5 } },
      { start: { x: 2, y: 1 }, end: { x: 3, y: 4 } },
      { start: { x: 1, y: 3 }, end: { x: 4, y: 2 } },
    ],
  },
  // Уровень 3 — 5 пар
  {
    pairs: [
      { start: { x: 0, y: 0 }, end: { x: 3, y: 3 } },
      { start: { x: 5, y: 0 }, end: { x: 2, y: 3 } },
      { start: { x: 0, y: 5 }, end: { x: 3, y: 2 } },
      { start: { x: 5, y: 5 }, end: { x: 2, y: 2 } },
      { start: { x: 1, y: 1 }, end: { x: 4, y: 4 } },
    ],
  },
  // Уровень 4 — сложнее
  {
    pairs: [
      { start: { x: 0, y: 0 }, end: { x: 5, y: 3 } },
      { start: { x: 2, y: 0 }, end: { x: 0, y: 4 } },
      { start: { x: 4, y: 0 }, end: { x: 5, y: 5 } },
      { start: { x: 0, y: 2 }, end: { x: 3, y: 5 } },
      { start: { x: 2, y: 2 }, end: { x: 1, y: 5 } },
    ],
  },
  // Уровень 5 — 6 пар
  {
    pairs: [
      { start: { x: 0, y: 0 }, end: { x: 4, y: 4 } },
      { start: { x: 5, y: 0 }, end: { x: 1, y: 4 } },
      { start: { x: 2, y: 0 }, end: { x: 0, y: 3 } },
      { start: { x: 0, y: 5 }, end: { x: 3, y: 2 } },
      { start: { x: 5, y: 5 }, end: { x: 2, y: 2 } },
      { start: { x: 3, y: 5 }, end: { x: 5, y: 2 } },
    ],
  },
]

/**
 * Flow Connect — соедини точки одного цвета
 * Линии не должны пересекаться
 */
export const FlowConnectGame: FC<FlowConnectGameProps> = ({ onBack }) => {
  const [gameState, setGameState] = useState<GameState>('menu')
  const [level, setLevel] = useState(0)
  const [colorPairs, setColorPairs] = useState<ColorPair[]>([])
  const [activePairIndex, setActivePairIndex] = useState<number | null>(null)
  const [moves, setMoves] = useState(0)

  const gridRef = useRef<HTMLDivElement>(null)
  const isDrawingRef = useRef(false)

  const { hapticSuccess, hapticImpact } = useTelegram()

  // Инициализация уровня
  const initLevel = useCallback((levelIndex: number) => {
    const levelData = LEVELS[levelIndex]
    const pairs: ColorPair[] = levelData.pairs.map((pair, i) => ({
      color: COLORS[i % COLORS.length],
      start: pair.start,
      end: pair.end,
      path: [],
    }))
    setColorPairs(pairs)
    setActivePairIndex(null)
    setMoves(0)
  }, [])

  // Старт игры
  const startGame = () => {
    hapticImpact('light')
    setLevel(0)
    initLevel(0)
    setGameState('playing')
  }

  // Следующий уровень
  const nextLevel = useCallback(() => {
    if (level + 1 < LEVELS.length) {
      setLevel(prev => prev + 1)
      initLevel(level + 1)
    } else {
      // Все уровни пройдены — начинаем сначала
      setLevel(0)
      initLevel(0)
    }
  }, [level, initLevel])

  // Проверка, занята ли клетка
  const isCellOccupied = useCallback((x: number, y: number, excludePairIndex?: number): number | null => {
    for (let i = 0; i < colorPairs.length; i++) {
      if (i === excludePairIndex) continue
      const pair = colorPairs[i]

      // Проверяем стартовую и конечную точки
      if ((pair.start.x === x && pair.start.y === y) || (pair.end.x === x && pair.end.y === y)) {
        return i
      }

      // Проверяем путь
      if (pair.path.some(p => p.x === x && p.y === y)) {
        return i
      }
    }
    return null
  }, [colorPairs])

  // Проверка, является ли клетка точкой (стартовой или конечной)
  const isDot = useCallback((x: number, y: number): { pairIndex: number; isStart: boolean } | null => {
    for (let i = 0; i < colorPairs.length; i++) {
      const pair = colorPairs[i]
      if (pair.start.x === x && pair.start.y === y) {
        return { pairIndex: i, isStart: true }
      }
      if (pair.end.x === x && pair.end.y === y) {
        return { pairIndex: i, isStart: false }
      }
    }
    return null
  }, [colorPairs])

  // Проверка соседства клеток
  const isAdjacent = (a: Position, b: Position): boolean => {
    const dx = Math.abs(a.x - b.x)
    const dy = Math.abs(a.y - b.y)
    return (dx === 1 && dy === 0) || (dx === 0 && dy === 1)
  }

  // Получить позицию из touch/mouse event
  const getGridPosition = (clientX: number, clientY: number): Position | null => {
    if (!gridRef.current) return null

    const rect = gridRef.current.getBoundingClientRect()
    const cellSize = rect.width / GRID_SIZE

    const x = Math.floor((clientX - rect.left) / cellSize)
    const y = Math.floor((clientY - rect.top) / cellSize)

    if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
      return { x, y }
    }
    return null
  }

  // Начало рисования
  const handleStart = (clientX: number, clientY: number) => {
    if (gameState !== 'playing') return

    const pos = getGridPosition(clientX, clientY)
    if (!pos) return

    const dot = isDot(pos.x, pos.y)
    if (dot) {
      // Начинаем с точки
      isDrawingRef.current = true
      setActivePairIndex(dot.pairIndex)

      // Очищаем существующий путь этой пары
      setColorPairs(prev => prev.map((pair, i) =>
        i === dot.pairIndex ? { ...pair, path: [] } : pair
      ))

      setMoves(m => m + 1)
      hapticImpact('light')
    } else {
      // Проверяем, есть ли здесь путь, который можно продолжить
      const occupiedBy = isCellOccupied(pos.x, pos.y)
      if (occupiedBy !== null) {
        const pair = colorPairs[occupiedBy]
        const pathIndex = pair.path.findIndex(p => p.x === pos.x && p.y === pos.y)

        if (pathIndex !== -1) {
          // Обрезаем путь до этой точки
          isDrawingRef.current = true
          setActivePairIndex(occupiedBy)
          setColorPairs(prev => prev.map((p, i) =>
            i === occupiedBy ? { ...p, path: p.path.slice(0, pathIndex + 1) } : p
          ))
          hapticImpact('light')
        }
      }
    }
  }

  // Продолжение рисования
  const handleMove = (clientX: number, clientY: number) => {
    if (!isDrawingRef.current || activePairIndex === null || gameState !== 'playing') return

    const pos = getGridPosition(clientX, clientY)
    if (!pos) return

    const pair = colorPairs[activePairIndex]
    const lastPos = pair.path.length > 0
      ? pair.path[pair.path.length - 1]
      : pair.start

    // Проверяем, что это соседняя клетка
    if (!isAdjacent(lastPos, pos)) return

    // Проверяем, не занята ли клетка другим путём
    const occupiedBy = isCellOccupied(pos.x, pos.y, activePairIndex)

    // Можно занимать только конечную точку своей пары
    const dot = isDot(pos.x, pos.y)
    if (dot && dot.pairIndex !== activePairIndex) return
    if (occupiedBy !== null) return

    // Проверяем, не идём ли мы обратно по своему пути
    const backtrackIndex = pair.path.findIndex(p => p.x === pos.x && p.y === pos.y)
    if (backtrackIndex !== -1) {
      // Обрезаем путь
      setColorPairs(prev => prev.map((p, i) =>
        i === activePairIndex ? { ...p, path: p.path.slice(0, backtrackIndex) } : p
      ))
      return
    }

    // Добавляем точку к пути
    if (!(pos.x === pair.start.x && pos.y === pair.start.y)) {
      setColorPairs(prev => prev.map((p, i) =>
        i === activePairIndex ? { ...p, path: [...p.path, pos] } : p
      ))
      hapticImpact('light')
    }

    // Проверяем, достигли ли конечной точки
    if (pos.x === pair.end.x && pos.y === pair.end.y) {
      isDrawingRef.current = false
      setActivePairIndex(null)
      hapticSuccess()
    }
  }

  // Конец рисования
  const handleEnd = () => {
    isDrawingRef.current = false
    setActivePairIndex(null)
  }

  // Touch events
  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault()
    const touch = e.touches[0]
    handleStart(touch.clientX, touch.clientY)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    e.preventDefault()
    const touch = e.touches[0]
    handleMove(touch.clientX, touch.clientY)
  }

  const handleTouchEnd = () => {
    handleEnd()
  }

  // Mouse events
  const handleMouseDown = (e: React.MouseEvent) => {
    handleStart(e.clientX, e.clientY)
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    handleMove(e.clientX, e.clientY)
  }

  const handleMouseUp = () => {
    handleEnd()
  }

  // Проверка победы
  useEffect(() => {
    if (gameState !== 'playing') return

    const allConnected = colorPairs.every(pair => {
      if (pair.path.length === 0) return false
      const lastPos = pair.path[pair.path.length - 1]
      return lastPos.x === pair.end.x && lastPos.y === pair.end.y
    })

    if (allConnected && colorPairs.length > 0) {
      setGameState('win')
      hapticSuccess()
    }
  }, [colorPairs, gameState, hapticSuccess])

  // Сброс уровня
  const resetLevel = () => {
    hapticImpact('light')
    initLevel(level)
  }

  // Подсчёт заполненных клеток
  const filledCells = colorPairs.reduce((sum, pair) => sum + pair.path.length, 0)
  const totalCells = GRID_SIZE * GRID_SIZE - colorPairs.length * 2 // Минус точки
  const completedPairs = colorPairs.filter(pair => {
    if (pair.path.length === 0) return false
    const lastPos = pair.path[pair.path.length - 1]
    return lastPos.x === pair.end.x && lastPos.y === pair.end.y
  }).length

  // Рендер клетки
  const renderCell = (x: number, y: number) => {
    // Проверяем, является ли это точкой
    const dot = isDot(x, y)
    if (dot) {
      const pair = colorPairs[dot.pairIndex]
      return (
        <div
          key={`${x}-${y}`}
          className="flex items-center justify-center bg-gray-900"
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center shadow-lg"
            style={{
              backgroundColor: pair.color,
              boxShadow: `0 0 15px ${pair.color}50`
            }}
          >
            <span className="text-white font-bold text-sm">
              {dot.pairIndex + 1}
            </span>
          </div>
        </div>
      )
    }

    // Проверяем, есть ли путь через эту клетку
    for (let i = 0; i < colorPairs.length; i++) {
      const pair = colorPairs[i]
      const pathIndex = pair.path.findIndex(p => p.x === x && p.y === y)
      if (pathIndex !== -1) {
        return (
          <div
            key={`${x}-${y}`}
            className="flex items-center justify-center"
            style={{ backgroundColor: `${pair.color}30` }}
          >
            <div
              className="w-6 h-6 rounded-full"
              style={{
                backgroundColor: pair.color,
                boxShadow: `0 0 8px ${pair.color}50`
              }}
            />
          </div>
        )
      }
    }

    // Пустая клетка
    return (
      <div
        key={`${x}-${y}`}
        className="bg-gray-900/50"
      />
    )
  }

  return (
    <div className="min-h-screen bg-black p-4 flex flex-col">
      {/* Шапка */}
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => {
            hapticImpact('light')
            if (gameState === 'menu') {
              onBack()
            } else {
              setGameState('menu')
            }
          }}
          className="w-10 h-10 rounded-lg bg-violet-500/20 border border-violet-500/50
                     flex items-center justify-center text-violet-400"
        >
          ←
        </button>
        <h1 className="text-xl font-cyber font-bold text-violet-400 tracking-wider">
          FLOW CONNECT
        </h1>
        <div className="w-10" />
      </div>

      {/* Меню */}
      {gameState === 'menu' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="text-6xl mb-4">🔗</div>

          <div className="text-center mb-4">
            <p className="text-violet-400/60 text-sm font-mono mb-2">
              CONNECT MATCHING DOTS
            </p>
            <p className="text-violet-400/60 text-sm font-mono">
              LINES CANNOT CROSS
            </p>
          </div>

          <button
            onClick={startGame}
            className="px-8 py-3 bg-violet-500/20 border border-violet-500 rounded-lg
                       text-violet-400 font-cyber font-bold tracking-wider
                       hover:bg-violet-500/30 active:scale-95 transition-all"
          >
            START GAME
          </button>
        </div>
      )}

      {/* Игра */}
      {gameState === 'playing' && (
        <div className="flex-1 flex flex-col items-center gap-4">
          {/* Статус */}
          <div className="flex justify-between w-full max-w-xs text-sm font-mono">
            <div className="text-violet-400">LEVEL {level + 1}</div>
            <div className="text-cyan-400">
              {completedPairs}/{colorPairs.length} PAIRS
            </div>
            <div className="text-yellow-400">MOVES: {moves}</div>
          </div>

          {/* Прогресс заполнения */}
          <div className="w-full max-w-xs h-2 bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-cyan-500 transition-all duration-300"
              style={{ width: `${(filledCells / totalCells) * 100}%` }}
            />
          </div>

          {/* Игровое поле */}
          <div
            ref={gridRef}
            className="grid gap-1 rounded-lg overflow-hidden border-2 border-violet-500/30 p-1 bg-gray-900/50 touch-none"
            style={{
              gridTemplateColumns: `repeat(${GRID_SIZE}, 48px)`,
              gridTemplateRows: `repeat(${GRID_SIZE}, 48px)`,
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            {Array.from({ length: GRID_SIZE }).map((_, y) =>
              Array.from({ length: GRID_SIZE }).map((_, x) => renderCell(x, y))
            )}
          </div>

          {/* Кнопка сброса */}
          <button
            onClick={resetLevel}
            className="px-6 py-2 bg-gray-500/20 border border-gray-500 rounded-lg
                       text-gray-400 font-mono hover:bg-gray-500/30 active:scale-95"
          >
            🔄 RESET
          </button>
        </div>
      )}

      {/* Победа */}
      {gameState === 'win' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="text-4xl mb-4">🎉</div>

          <h2 className="text-2xl font-cyber font-bold text-yellow-400">LEVEL COMPLETE!</h2>

          <div className="text-center">
            <div className="text-violet-400 font-mono mb-2">
              MOVES: <span className="text-yellow-400">{moves}</span>
            </div>
          </div>

          <div className="flex gap-4 mt-4">
            <button
              onClick={nextLevel}
              className="px-6 py-2 bg-violet-500/20 border border-violet-500 rounded-lg
                         text-violet-400 font-mono hover:bg-violet-500/30 active:scale-95"
            >
              NEXT LEVEL
            </button>
            <button
              onClick={onBack}
              className="px-6 py-2 bg-gray-500/20 border border-gray-500 rounded-lg
                         text-gray-400 font-mono hover:bg-gray-500/30 active:scale-95"
            >
              EXIT
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default FlowConnectGame
