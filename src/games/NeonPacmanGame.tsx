import { type FC, useState, useEffect, useCallback, useRef } from 'react'
import { useTelegram } from '@/hooks/useTelegram'

interface NeonPacmanGameProps {
  onBack: () => void
}

type Direction = 'up' | 'down' | 'left' | 'right'
type GameState = 'menu' | 'playing' | 'gameover' | 'win'

// Размер игрового поля
const GRID_SIZE = 12

// Типы клеток
const EMPTY = 0
const WALL = 1
const DOT = 2
const PLAYER = 3
const GHOST = 4
const POWER = 5

// Уровни (12x12) — киберпанк лабиринты
const LEVELS = [
  // Уровень 1 — простой
  [
    [1,1,1,1,1,1,1,1,1,1,1,1],
    [1,3,2,2,2,2,2,2,2,2,2,1],
    [1,2,1,1,2,1,1,2,1,1,2,1],
    [1,5,1,2,2,2,2,2,2,1,2,1],
    [1,2,2,2,1,1,1,1,2,2,2,1],
    [1,2,1,2,2,2,2,2,2,1,2,1],
    [1,2,1,2,1,1,1,1,2,1,2,1],
    [1,2,2,2,2,2,2,2,2,2,5,1],
    [1,2,1,1,2,1,1,2,1,1,2,1],
    [1,2,2,2,2,2,2,2,2,2,2,1],
    [1,4,2,2,2,2,2,2,2,2,4,1],
    [1,1,1,1,1,1,1,1,1,1,1,1],
  ],
  // Уровень 2 — сложнее
  [
    [1,1,1,1,1,1,1,1,1,1,1,1],
    [1,3,2,2,1,2,2,1,2,2,2,1],
    [1,2,1,2,1,2,2,1,2,1,2,1],
    [1,5,1,2,2,2,2,2,2,1,2,1],
    [1,2,1,1,1,2,2,1,1,1,2,1],
    [1,2,2,2,2,2,2,2,2,2,2,1],
    [1,2,1,1,1,2,2,1,1,1,2,1],
    [1,2,1,2,2,2,2,2,2,1,5,1],
    [1,2,1,2,1,2,2,1,2,1,2,1],
    [1,2,2,2,1,2,2,1,2,2,2,1],
    [1,4,2,2,2,2,2,2,2,2,4,1],
    [1,1,1,1,1,1,1,1,1,1,1,1],
  ],
  // Уровень 3 — три призрака
  [
    [1,1,1,1,1,1,1,1,1,1,1,1],
    [1,3,2,2,2,1,1,2,2,2,4,1],
    [1,2,1,1,2,2,2,2,1,1,2,1],
    [1,2,2,2,2,1,1,2,2,2,2,1],
    [1,5,1,2,2,2,2,2,2,1,2,1],
    [1,2,1,1,1,0,0,1,1,1,2,1],
    [1,2,1,1,1,0,0,1,1,1,2,1],
    [1,2,1,2,2,2,2,2,2,1,5,1],
    [1,2,2,2,2,1,1,2,2,2,2,1],
    [1,2,1,1,2,2,2,2,1,1,2,1],
    [1,4,2,2,2,2,2,2,2,2,4,1],
    [1,1,1,1,1,1,1,1,1,1,1,1],
  ],
]

interface Position {
  x: number
  y: number
}

interface Ghost {
  pos: Position
  direction: Direction
  color: string
}

const GHOST_COLORS = ['#ff6b6b', '#4ecdc4', '#ffe66d', '#95e1d3']

/**
 * Neon Pacman — киберпанк версия пэкмана
 * Собирай data-точки, избегай вирусов
 */
export const NeonPacmanGame: FC<NeonPacmanGameProps> = ({ onBack }) => {
  const [gameState, setGameState] = useState<GameState>('menu')
  const [level, setLevel] = useState(0)
  const [grid, setGrid] = useState<number[][]>([])
  const [playerPos, setPlayerPos] = useState<Position>({ x: 1, y: 1 })
  const [ghosts, setGhosts] = useState<Ghost[]>([])
  const [dotCount, setDotCount] = useState(0)
  const [collectedDots, setCollectedDots] = useState(0)
  const [lives, setLives] = useState(3)
  const [score, setScore] = useState(0)
  const [isPowered, setIsPowered] = useState(false)
  const [powerTimer, setPowerTimer] = useState(0)

  const gameLoopRef = useRef<number | null>(null)
  const lastMoveRef = useRef<number>(0)
  const directionRef = useRef<Direction>('right')
  const touchStartRef = useRef<Position | null>(null)

  const { hapticSuccess, hapticError, hapticImpact } = useTelegram()

  // Инициализация уровня
  const initLevel = useCallback((levelIndex: number) => {
    const levelData = LEVELS[levelIndex]
    const newGrid = levelData.map(row => [...row])

    let dots = 0
    let player: Position = { x: 1, y: 1 }
    const newGhosts: Ghost[] = []
    let ghostIndex = 0

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (newGrid[y][x] === DOT || newGrid[y][x] === POWER) dots++
        if (newGrid[y][x] === PLAYER) {
          player = { x, y }
          newGrid[y][x] = EMPTY
        }
        if (newGrid[y][x] === GHOST) {
          newGhosts.push({
            pos: { x, y },
            direction: 'left',
            color: GHOST_COLORS[ghostIndex % GHOST_COLORS.length],
          })
          ghostIndex++
          newGrid[y][x] = EMPTY
        }
      }
    }

    setGrid(newGrid)
    setPlayerPos(player)
    setGhosts(newGhosts)
    setDotCount(dots)
    setCollectedDots(0)
    setIsPowered(false)
    setPowerTimer(0)
    directionRef.current = 'right'
  }, [])

  // Старт игры
  const startGame = () => {
    hapticImpact('light')
    setLevel(0)
    setLives(3)
    setScore(0)
    initLevel(0)
    setGameState('playing')
  }

  // Следующий уровень
  const nextLevel = useCallback(() => {
    if (level + 1 < LEVELS.length) {
      setLevel(prev => prev + 1)
      initLevel(level + 1)
      setGameState('playing')
    } else {
      setGameState('win')
    }
  }, [level, initLevel])


  // Движение игрока
  const movePlayer = useCallback((dir: Direction) => {
    if (gameState !== 'playing') return

    setPlayerPos(prev => {
      let newX = prev.x
      let newY = prev.y

      switch (dir) {
        case 'up': newY--; break
        case 'down': newY++; break
        case 'left': newX--; break
        case 'right': newX++; break
      }

      // Проверка стены
      if (newX < 0 || newX >= GRID_SIZE || newY < 0 || newY >= GRID_SIZE) {
        return prev
      }
      if (grid[newY]?.[newX] === WALL) {
        return prev
      }

      // Собираем точки
      if (grid[newY][newX] === DOT) {
        setGrid(g => {
          const newGrid = g.map(row => [...row])
          newGrid[newY][newX] = EMPTY
          return newGrid
        })
        setCollectedDots(c => c + 1)
        setScore(s => s + 10)
        hapticSuccess()
      }

      // Power-up
      if (grid[newY][newX] === POWER) {
        setGrid(g => {
          const newGrid = g.map(row => [...row])
          newGrid[newY][newX] = EMPTY
          return newGrid
        })
        setCollectedDots(c => c + 1)
        setScore(s => s + 50)
        setIsPowered(true)
        setPowerTimer(5000) // 5 секунд
        hapticImpact('heavy')
      }

      return { x: newX, y: newY }
    })

    directionRef.current = dir
  }, [gameState, grid, hapticSuccess, hapticImpact])

  // Движение призраков
  const moveGhosts = useCallback(() => {
    setGhosts(prev => {
      return prev.map(ghost => {
        const directions: Direction[] = ['up', 'down', 'left', 'right']
        const validMoves: Direction[] = []

        for (const dir of directions) {
          let newX = ghost.pos.x
          let newY = ghost.pos.y

          switch (dir) {
            case 'up': newY--; break
            case 'down': newY++; break
            case 'left': newX--; break
            case 'right': newX++; break
          }

          if (newX >= 0 && newX < GRID_SIZE && newY >= 0 && newY < GRID_SIZE) {
            if (grid[newY]?.[newX] !== WALL) {
              validMoves.push(dir)
            }
          }
        }

        if (validMoves.length === 0) return ghost

        // 60% шанс продолжить в том же направлении
        let newDir = ghost.direction
        if (!validMoves.includes(ghost.direction) || Math.random() > 0.6) {
          newDir = validMoves[Math.floor(Math.random() * validMoves.length)]
        }

        let newX = ghost.pos.x
        let newY = ghost.pos.y

        switch (newDir) {
          case 'up': newY--; break
          case 'down': newY++; break
          case 'left': newX--; break
          case 'right': newX++; break
        }

        return { ...ghost, pos: { x: newX, y: newY }, direction: newDir }
      })
    })
  }, [grid])

  // Power-up таймер
  useEffect(() => {
    if (!isPowered || powerTimer <= 0) return

    const timer = setInterval(() => {
      setPowerTimer(prev => {
        if (prev <= 100) {
          setIsPowered(false)
          return 0
        }
        return prev - 100
      })
    }, 100)

    return () => clearInterval(timer)
  }, [isPowered, powerTimer])

  // Игровой цикл
  useEffect(() => {
    if (gameState !== 'playing') return

    const gameLoop = (timestamp: number) => {
      // Движение призраков каждые 350мс (или 500мс если powered)
      const ghostSpeed = isPowered ? 500 : 350
      if (timestamp - lastMoveRef.current > ghostSpeed) {
        moveGhosts()
        lastMoveRef.current = timestamp
      }

      gameLoopRef.current = requestAnimationFrame(gameLoop)
    }

    gameLoopRef.current = requestAnimationFrame(gameLoop)

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current)
      }
    }
  }, [gameState, moveGhosts, isPowered])

  // Проверка столкновения с призраком
  useEffect(() => {
    if (gameState !== 'playing') return

    const hitGhost = ghosts.find(g => g.pos.x === playerPos.x && g.pos.y === playerPos.y)

    if (hitGhost) {
      if (isPowered) {
        // Съедаем призрака
        setGhosts(prev => prev.filter(g => g !== hitGhost))
        setScore(s => s + 200)
        hapticSuccess()
      } else {
        // Теряем жизнь
        hapticError()

        if (lives <= 1) {
          setLives(0)
          setGameState('gameover')
        } else {
          setLives(prev => prev - 1)
          // Респаун игрока
          const levelData = LEVELS[level]
          for (let y = 0; y < GRID_SIZE; y++) {
            for (let x = 0; x < GRID_SIZE; x++) {
              if (levelData[y][x] === PLAYER) {
                setPlayerPos({ x, y })
                break
              }
            }
          }
        }
      }
    }
  }, [playerPos, ghosts, lives, level, gameState, isPowered, hapticError, hapticSuccess])

  // Проверка победы на уровне
  useEffect(() => {
    if (gameState === 'playing' && collectedDots === dotCount && dotCount > 0) {
      hapticSuccess()
      setTimeout(nextLevel, 500)
    }
  }, [collectedDots, dotCount, gameState, nextLevel, hapticSuccess])

  // Обработка клавиатуры
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault()
          movePlayer('up')
          break
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault()
          movePlayer('down')
          break
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault()
          movePlayer('left')
          break
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault()
          movePlayer('right')
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [movePlayer])

  // Обработка свайпов
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return

    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x
    const deltaY = e.changedTouches[0].clientY - touchStartRef.current.y
    const minSwipe = 30

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX > minSwipe) movePlayer('right')
      else if (deltaX < -minSwipe) movePlayer('left')
    } else {
      if (deltaY > minSwipe) movePlayer('down')
      else if (deltaY < -minSwipe) movePlayer('up')
    }

    touchStartRef.current = null
  }

  // Кнопки управления
  const ControlButton: FC<{ dir: Direction; emoji: string }> = ({ dir, emoji }) => (
    <button
      onTouchStart={() => { hapticImpact('light'); movePlayer(dir) }}
      onMouseDown={() => movePlayer(dir)}
      className="w-14 h-14 rounded-lg bg-cyan-500/20 border border-cyan-500/50
                 flex items-center justify-center text-2xl active:scale-95
                 active:bg-cyan-500/40 transition-all"
    >
      {emoji}
    </button>
  )

  // Рендер клетки
  const renderCell = (cell: number, x: number, y: number) => {
    const isPlayer = playerPos.x === x && playerPos.y === y
    const ghost = ghosts.find(g => g.pos.x === x && g.pos.y === y)

    let content = null
    let bgClass = 'bg-gray-900'

    if (cell === WALL) {
      bgClass = 'bg-cyan-900/50 border border-cyan-500/30'
    } else if (cell === DOT) {
      content = <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
    } else if (cell === POWER) {
      content = <div className="w-4 h-4 rounded-full bg-yellow-400 animate-pulse shadow-lg shadow-yellow-400/50" />
    }

    if (isPlayer) {
      content = (
        <div className={`text-lg ${isPowered ? 'animate-pulse text-yellow-400' : 'text-cyan-400'}`}>
          ◉
        </div>
      )
    }

    if (ghost) {
      content = (
        <div
          className={`text-lg ${isPowered ? 'opacity-50' : ''}`}
          style={{ color: isPowered ? '#6b7280' : ghost.color }}
        >
          👾
        </div>
      )
    }

    return (
      <div
        key={`${x}-${y}`}
        className={`w-7 h-7 flex items-center justify-center ${bgClass}`}
      >
        {content}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-black p-4 flex flex-col">
      {/* Шапка */}
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => {
            hapticImpact('light')
            if (gameState === 'menu' || gameState === 'gameover' || gameState === 'win') {
              onBack()
            } else {
              setGameState('menu')
            }
          }}
          className="w-10 h-10 rounded-lg bg-cyan-500/20 border border-cyan-500/50
                     flex items-center justify-center text-cyan-400"
        >
          ←
        </button>
        <h1 className="text-xl font-cyber font-bold text-cyan-400 tracking-wider">
          NEON PACMAN
        </h1>
        <div className="w-10" />
      </div>

      {/* Меню */}
      {gameState === 'menu' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="text-6xl mb-4">◉👾</div>

          <div className="text-center mb-4">
            <p className="text-cyan-400/60 text-sm font-mono mb-2">
              COLLECT DATA POINTS
            </p>
            <p className="text-cyan-400/60 text-sm font-mono">
              AVOID VIRUS GHOSTS
            </p>
          </div>

          <button
            onClick={startGame}
            className="px-8 py-3 bg-cyan-500/20 border border-cyan-500 rounded-lg
                       text-cyan-400 font-cyber font-bold tracking-wider
                       hover:bg-cyan-500/30 active:scale-95 transition-all"
          >
            START GAME
          </button>
        </div>
      )}

      {/* Игра */}
      {gameState === 'playing' && (
        <div
          className="flex-1 flex flex-col items-center gap-3"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Статус */}
          <div className="flex justify-between w-full max-w-xs text-sm font-mono">
            <div className="text-red-400">❤️ {lives}</div>
            <div className="text-cyan-400">⚡ {score}</div>
            <div className="text-yellow-400">◉ {collectedDots}/{dotCount}</div>
          </div>

          {/* Power-up индикатор */}
          {isPowered && (
            <div className="text-yellow-400 text-sm font-mono animate-pulse">
              ⚡ POWER MODE: {Math.ceil(powerTimer / 1000)}s
            </div>
          )}

          {/* Уровень */}
          <div className="text-cyan-400/50 text-xs font-mono">LEVEL {level + 1}</div>

          {/* Игровое поле */}
          <div
            className="grid gap-0 rounded-lg overflow-hidden border-2 border-cyan-500/30"
            style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, 28px)` }}
          >
            {grid.map((row, y) =>
              row.map((cell, x) => renderCell(cell, x, y))
            )}
          </div>

          {/* Управление */}
          <div className="mt-4">
            <div className="flex flex-col items-center gap-2">
              <ControlButton dir="up" emoji="▲" />
              <div className="flex gap-8">
                <ControlButton dir="left" emoji="◀" />
                <ControlButton dir="right" emoji="▶" />
              </div>
              <ControlButton dir="down" emoji="▼" />
            </div>
          </div>
        </div>
      )}

      {/* Game Over */}
      {gameState === 'gameover' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="text-4xl mb-4">💀</div>

          <h2 className="text-2xl font-cyber font-bold text-red-400">GAME OVER</h2>

          <div className="text-cyan-400 font-mono">
            SCORE: <span className="text-yellow-400">{score}</span>
          </div>

          <div className="flex gap-4 mt-4">
            <button
              onClick={startGame}
              className="px-6 py-2 bg-cyan-500/20 border border-cyan-500 rounded-lg
                         text-cyan-400 font-mono hover:bg-cyan-500/30 active:scale-95"
            >
              RETRY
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

      {/* Победа */}
      {gameState === 'win' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="text-4xl mb-4">🏆</div>

          <h2 className="text-2xl font-cyber font-bold text-yellow-400">VICTORY!</h2>

          <div className="text-cyan-400 font-mono">
            FINAL SCORE: <span className="text-yellow-400">{score}</span>
          </div>

          <div className="flex gap-4 mt-4">
            <button
              onClick={startGame}
              className="px-6 py-2 bg-cyan-500/20 border border-cyan-500 rounded-lg
                         text-cyan-400 font-mono hover:bg-cyan-500/30 active:scale-95"
            >
              PLAY AGAIN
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

export default NeonPacmanGame
