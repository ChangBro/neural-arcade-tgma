// 2048 Space Galaxy - космическая версия 2048
// Стиль: космос, звёзды, планеты

import { useState, useEffect, useCallback, useRef } from 'react'
import { useTelegram } from '@/hooks/useTelegram'

interface SpaceGalaxyGameProps {
  onBack: () => void
}

type GridSize = 4 | 5 | 6 | 7
type Direction = 'up' | 'down' | 'left' | 'right'

interface Tile {
  id: number
  value: number
  row: number
  col: number
  isNew: boolean
  isMerged: boolean
}

// Названия планет для значений плиток
const PLANET_NAMES: Record<number, string> = {
  2: '☄️',      // Астероид
  4: '🌑',      // Луна
  8: '🔴',      // Марс
  16: '🌍',     // Земля
  32: '🟠',     // Юпитер
  64: '🪐',     // Сатурн
  128: '🔵',    // Уран
  256: '💜',    // Нептун
  512: '⭐',    // Звезда
  1024: '🌟',   // Сверхновая
  2048: '🌌',   // Галактика
  4096: '🕳️',  // Чёрная дыра
  8192: '✨',   // Вселенная
}

// Цвета для плиток
const TILE_COLORS: Record<number, { bg: string; glow: string }> = {
  2: { bg: 'from-gray-600 to-gray-700', glow: 'shadow-gray-500/50' },
  4: { bg: 'from-slate-500 to-slate-600', glow: 'shadow-slate-400/50' },
  8: { bg: 'from-red-600 to-red-700', glow: 'shadow-red-500/50' },
  16: { bg: 'from-blue-500 to-green-500', glow: 'shadow-blue-400/50' },
  32: { bg: 'from-orange-500 to-orange-600', glow: 'shadow-orange-400/50' },
  64: { bg: 'from-amber-500 to-yellow-600', glow: 'shadow-amber-400/50' },
  128: { bg: 'from-cyan-500 to-blue-600', glow: 'shadow-cyan-400/50' },
  256: { bg: 'from-purple-500 to-indigo-600', glow: 'shadow-purple-400/50' },
  512: { bg: 'from-yellow-400 to-orange-500', glow: 'shadow-yellow-400/60' },
  1024: { bg: 'from-yellow-300 to-amber-400', glow: 'shadow-yellow-300/70' },
  2048: { bg: 'from-violet-500 to-purple-600', glow: 'shadow-violet-400/80' },
  4096: { bg: 'from-gray-900 to-black', glow: 'shadow-purple-900/90' },
  8192: { bg: 'from-white to-blue-200', glow: 'shadow-white/100' },
}

// Звезда на фоне
interface Star {
  id: number
  x: number
  y: number
  size: number
  opacity: number
  speed: number
}

export default function SpaceGalaxyGame({ onBack }: SpaceGalaxyGameProps) {
  const { hapticImpact, hapticSuccess, hapticError, sendData } = useTelegram()

  // Состояние игры
  const [gridSize, setGridSize] = useState<GridSize>(4)
  const [tiles, setTiles] = useState<Tile[]>([])
  const [score, setScore] = useState(0)
  const [bestScore, setBestScore] = useState(0)
  const [gameOver, setGameOver] = useState(false)
  const [won, setWon] = useState(false)
  const [showMenu, setShowMenu] = useState(true)
  const [stars, setStars] = useState<Star[]>([])

  // Для свайпов
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const tileIdRef = useRef(0)

  // Загрузка лучшего результата
  useEffect(() => {
    const saved = localStorage.getItem(`space2048_best_${gridSize}`)
    if (saved) setBestScore(parseInt(saved))
  }, [gridSize])

  // Создание звёзд для фона
  useEffect(() => {
    const newStars: Star[] = []
    for (let i = 0; i < 100; i++) {
      newStars.push({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        size: Math.random() * 2 + 1,
        opacity: Math.random() * 0.8 + 0.2,
        speed: Math.random() * 2 + 1,
      })
    }
    setStars(newStars)
  }, [])

  // Анимация звёзд
  useEffect(() => {
    if (showMenu) return

    const interval = setInterval(() => {
      setStars(prev => prev.map(star => ({
        ...star,
        opacity: 0.2 + Math.sin(Date.now() / 1000 * star.speed) * 0.4,
      })))
    }, 100)

    return () => clearInterval(interval)
  }, [showMenu])

  // Инициализация игры
  const initGame = useCallback(() => {
    const newTiles: Tile[] = []

    // Добавляем 2 начальные плитки
    for (let i = 0; i < 2; i++) {
      const tile = addRandomTile(newTiles, gridSize)
      if (tile) newTiles.push(tile)
    }

    setTiles(newTiles)
    setScore(0)
    setGameOver(false)
    setWon(false)
    setShowMenu(false)
    hapticImpact('medium')
  }, [gridSize, hapticImpact])

  // Добавление случайной плитки
  const addRandomTile = (currentTiles: Tile[], size: GridSize): Tile | null => {
    const emptyCells: { row: number; col: number }[] = []

    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (!currentTiles.some(t => t.row === row && t.col === col)) {
          emptyCells.push({ row, col })
        }
      }
    }

    if (emptyCells.length === 0) return null

    const { row, col } = emptyCells[Math.floor(Math.random() * emptyCells.length)]
    tileIdRef.current++

    return {
      id: tileIdRef.current,
      value: Math.random() < 0.9 ? 2 : 4,
      row,
      col,
      isNew: true,
      isMerged: false,
    }
  }

  // Движение плиток
  const move = useCallback((direction: Direction) => {
    if (gameOver || won) return

    let newTiles = tiles.map(t => ({ ...t, isNew: false, isMerged: false }))
    let moved = false
    let addedScore = 0

    const getVector = () => {
      switch (direction) {
        case 'up': return { row: -1, col: 0 }
        case 'down': return { row: 1, col: 0 }
        case 'left': return { row: 0, col: -1 }
        case 'right': return { row: 0, col: 1 }
      }
    }

    const vector = getVector()
    const isForward = vector.row === 1 || vector.col === 1

    // Сортировка плиток для правильного порядка обработки
    const sortedTiles = [...newTiles].sort((a, b) => {
      if (vector.row !== 0) {
        return isForward ? b.row - a.row : a.row - b.row
      }
      return isForward ? b.col - a.col : a.col - b.col
    })

    const merged: number[] = []

    for (const tile of sortedTiles) {
      let newRow = tile.row
      let newCol = tile.col

      // Двигаем плитку до упора
      while (true) {
        const nextRow = newRow + vector.row
        const nextCol = newCol + vector.col

        if (nextRow < 0 || nextRow >= gridSize || nextCol < 0 || nextCol >= gridSize) {
          break
        }

        const blocking = newTiles.find(t =>
          t.id !== tile.id && t.row === nextRow && t.col === nextCol
        )

        if (blocking) {
          // Слияние
          if (blocking.value === tile.value && !merged.includes(blocking.id)) {
            newTiles = newTiles.filter(t => t.id !== tile.id)
            const mergedTile = newTiles.find(t => t.id === blocking.id)
            if (mergedTile) {
              mergedTile.value *= 2
              mergedTile.isMerged = true
              merged.push(blocking.id)
              addedScore += mergedTile.value
              moved = true

              // Проверка победы
              if (mergedTile.value === 2048) {
                setWon(true)
                hapticSuccess()
              }
            }
          }
          break
        }

        newRow = nextRow
        newCol = nextCol
      }

      if (newRow !== tile.row || newCol !== tile.col) {
        const movedTile = newTiles.find(t => t.id === tile.id)
        if (movedTile) {
          movedTile.row = newRow
          movedTile.col = newCol
          moved = true
        }
      }
    }

    if (moved) {
      hapticImpact('light')

      // Добавляем новую плитку
      const newTile = addRandomTile(newTiles, gridSize)
      if (newTile) newTiles.push(newTile)

      setTiles(newTiles)
      setScore(prev => {
        const newScore = prev + addedScore
        if (newScore > bestScore) {
          setBestScore(newScore)
          localStorage.setItem(`space2048_best_${gridSize}`, newScore.toString())
        }
        return newScore
      })

      // Проверка на конец игры
      if (!canMove(newTiles, gridSize)) {
        setGameOver(true)
        hapticError()
      }
    }
  }, [tiles, gridSize, gameOver, won, bestScore, hapticImpact, hapticSuccess, hapticError])

  // Проверка возможности хода
  const canMove = (currentTiles: Tile[], size: GridSize): boolean => {
    // Есть пустые клетки
    if (currentTiles.length < size * size) return true

    // Можно объединить
    for (const tile of currentTiles) {
      const neighbors = [
        currentTiles.find(t => t.row === tile.row - 1 && t.col === tile.col),
        currentTiles.find(t => t.row === tile.row + 1 && t.col === tile.col),
        currentTiles.find(t => t.row === tile.row && t.col === tile.col - 1),
        currentTiles.find(t => t.row === tile.row && t.col === tile.col + 1),
      ]

      if (neighbors.some(n => n?.value === tile.value)) return true
    }

    return false
  }

  // Обработка свайпов
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return

    const dx = e.changedTouches[0].clientX - touchStartRef.current.x
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y
    const absDx = Math.abs(dx)
    const absDy = Math.abs(dy)

    if (Math.max(absDx, absDy) < 30) return

    if (absDx > absDy) {
      move(dx > 0 ? 'right' : 'left')
    } else {
      move(dy > 0 ? 'down' : 'up')
    }

    touchStartRef.current = null
  }

  // Обработка клавиатуры
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowUp': move('up'); break
        case 'ArrowDown': move('down'); break
        case 'ArrowLeft': move('left'); break
        case 'ArrowRight': move('right'); break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [move])

  // Размер ячейки в зависимости от сетки
  const getCellSize = () => {
    switch (gridSize) {
      case 4: return 'w-16 h-16 text-2xl'
      case 5: return 'w-14 h-14 text-xl'
      case 6: return 'w-12 h-12 text-lg'
      case 7: return 'w-10 h-10 text-base'
    }
  }

  // Отправка результата
  const submitScore = () => {
    sendData({
      game: 'space-galaxy-2048',
      score,
      gridSize,
      won,
    })
  }

  // Меню выбора размера
  if (showMenu) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 relative overflow-hidden">
        {/* Звёзды на фоне */}
        <div className="absolute inset-0">
          {stars.map(star => (
            <div
              key={star.id}
              className="absolute rounded-full bg-white"
              style={{
                left: `${star.x}%`,
                top: `${star.y}%`,
                width: star.size,
                height: star.size,
                opacity: star.opacity,
              }}
            />
          ))}
        </div>

        {/* Туманность */}
        <div className="absolute inset-0 bg-gradient-radial from-purple-900/20 via-transparent to-transparent" />
        <div className="absolute top-1/4 left-1/4 w-1/2 h-1/2 bg-blue-500/10 blur-3xl rounded-full" />

        <div className="relative z-10 text-center">
          <h1 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-blue-400 to-cyan-400 mb-2">
            🌌 2048
          </h1>
          <p className="text-purple-300/60 text-sm mb-8">Space Galaxy Edition</p>

          <p className="text-blue-300/80 mb-6">Выбери размер поля:</p>

          <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto mb-8">
            {([4, 5, 6, 7] as GridSize[]).map(size => (
              <button
                key={size}
                onClick={() => {
                  setGridSize(size)
                  hapticImpact('light')
                }}
                className={`p-4 rounded-xl border-2 transition-all ${
                  gridSize === size
                    ? 'border-cyan-400 bg-cyan-500/20 shadow-lg shadow-cyan-500/30'
                    : 'border-purple-500/30 bg-purple-900/20 hover:border-purple-400/50'
                }`}
              >
                <div className="text-2xl font-bold text-white">{size}×{size}</div>
                <div className="text-xs text-purple-300/60">{size * size} клеток</div>
              </button>
            ))}
          </div>

          <button
            onClick={initGame}
            className="px-8 py-4 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-bold text-lg shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 transition-all active:scale-95"
          >
            🚀 Начать игру
          </button>

          <button
            onClick={onBack}
            className="block mx-auto mt-4 text-purple-400/60 hover:text-purple-300 transition-colors"
          >
            ← Назад в меню
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="min-h-screen bg-black flex flex-col items-center justify-center p-4 relative overflow-hidden select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Звёзды на фоне */}
      <div className="absolute inset-0 pointer-events-none">
        {stars.map(star => (
          <div
            key={star.id}
            className="absolute rounded-full bg-white transition-opacity duration-500"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
            }}
          />
        ))}
      </div>

      {/* Туманности */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 blur-3xl rounded-full" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-600/10 blur-3xl rounded-full" />

      {/* Заголовок и счёт */}
      <div className="relative z-10 w-full max-w-sm mb-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-cyan-400">
              🌌 2048
            </h1>
            <p className="text-xs text-purple-400/60">{gridSize}×{gridSize} Grid</p>
          </div>

          <div className="flex gap-2">
            <div className="bg-purple-900/50 rounded-lg px-3 py-2 text-center border border-purple-500/30">
              <div className="text-xs text-purple-300/60">Счёт</div>
              <div className="text-lg font-bold text-white">{score}</div>
            </div>
            <div className="bg-blue-900/50 rounded-lg px-3 py-2 text-center border border-blue-500/30">
              <div className="text-xs text-blue-300/60">Лучший</div>
              <div className="text-lg font-bold text-cyan-400">{bestScore}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Игровое поле */}
      <div
        className="relative z-10 bg-purple-900/30 backdrop-blur-sm rounded-2xl p-2 border border-purple-500/30 shadow-xl shadow-purple-500/20"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
          gap: '8px',
        }}
      >
        {/* Пустые ячейки */}
        {Array.from({ length: gridSize * gridSize }).map((_, i) => (
          <div
            key={`empty-${i}`}
            className={`${getCellSize()} rounded-lg bg-purple-950/50 border border-purple-800/30`}
          />
        ))}

        {/* Плитки */}
        {tiles.map(tile => {
          const colors = TILE_COLORS[tile.value] || TILE_COLORS[2]
          const emoji = PLANET_NAMES[tile.value] || '🌟'

          return (
            <div
              key={tile.id}
              className={`
                ${getCellSize()}
                absolute rounded-lg
                bg-gradient-to-br ${colors.bg}
                flex items-center justify-center
                font-bold text-white
                shadow-lg ${colors.glow}
                transition-all duration-150
                ${tile.isNew ? 'animate-pop' : ''}
                ${tile.isMerged ? 'animate-pulse-once' : ''}
              `}
              style={{
                top: `calc(${tile.row} * (100% / ${gridSize}) + 8px)`,
                left: `calc(${tile.col} * (100% / ${gridSize}) + 8px)`,
                width: `calc(100% / ${gridSize} - 8px)`,
                height: `calc(100% / ${gridSize} - 8px)`,
              }}
            >
              <span className="drop-shadow-lg">{emoji}</span>
              {tile.value >= 1024 && (
                <div className="absolute inset-0 rounded-lg animate-pulse bg-white/20" />
              )}
            </div>
          )
        })}
      </div>

      {/* Кнопки управления */}
      <div className="relative z-10 mt-6 grid grid-cols-3 gap-2 w-40">
        <div />
        <button
          onClick={() => move('up')}
          className="p-3 bg-purple-800/50 rounded-lg border border-purple-500/30 active:bg-purple-700/50 transition-colors"
        >
          <span className="text-white text-xl">↑</span>
        </button>
        <div />
        <button
          onClick={() => move('left')}
          className="p-3 bg-purple-800/50 rounded-lg border border-purple-500/30 active:bg-purple-700/50 transition-colors"
        >
          <span className="text-white text-xl">←</span>
        </button>
        <button
          onClick={() => move('down')}
          className="p-3 bg-purple-800/50 rounded-lg border border-purple-500/30 active:bg-purple-700/50 transition-colors"
        >
          <span className="text-white text-xl">↓</span>
        </button>
        <button
          onClick={() => move('right')}
          className="p-3 bg-purple-800/50 rounded-lg border border-purple-500/30 active:bg-purple-700/50 transition-colors"
        >
          <span className="text-white text-xl">→</span>
        </button>
      </div>

      {/* Кнопки действий */}
      <div className="relative z-10 mt-4 flex gap-3">
        <button
          onClick={() => setShowMenu(true)}
          className="px-4 py-2 bg-purple-900/50 rounded-lg border border-purple-500/30 text-purple-300 text-sm hover:bg-purple-800/50 transition-colors"
        >
          Размер
        </button>
        <button
          onClick={initGame}
          className="px-4 py-2 bg-blue-900/50 rounded-lg border border-blue-500/30 text-blue-300 text-sm hover:bg-blue-800/50 transition-colors"
        >
          🔄 Заново
        </button>
      </div>

      {/* Game Over оверлей */}
      {gameOver && (
        <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center p-6 bg-purple-900/50 rounded-2xl border border-purple-500/30">
            <h2 className="text-3xl font-bold text-red-400 mb-2">💥 Game Over</h2>
            <p className="text-purple-300 mb-4">Финальный счёт: <span className="text-white font-bold">{score}</span></p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={initGame}
                className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-bold shadow-lg shadow-purple-500/30 active:scale-95 transition-transform"
              >
                🚀 Ещё раз
              </button>
              <button
                onClick={submitScore}
                className="px-6 py-3 bg-cyan-600 rounded-xl text-white font-bold shadow-lg shadow-cyan-500/30 active:scale-95 transition-transform"
              >
                📤 Отправить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Win оверлей */}
      {won && !gameOver && (
        <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center p-6 bg-purple-900/50 rounded-2xl border border-cyan-500/50">
            <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400 mb-2">
              🌌 Победа!
            </h2>
            <p className="text-purple-300 mb-4">Ты достиг галактики! Счёт: <span className="text-white font-bold">{score}</span></p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => setWon(false)}
                className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-bold shadow-lg shadow-purple-500/30 active:scale-95 transition-transform"
              >
                ▶️ Продолжить
              </button>
              <button
                onClick={submitScore}
                className="px-6 py-3 bg-cyan-600 rounded-xl text-white font-bold shadow-lg shadow-cyan-500/30 active:scale-95 transition-transform"
              >
                📤 Отправить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
