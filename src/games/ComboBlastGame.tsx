import { useState, useCallback, useEffect } from 'react'
import { RotateCcw, Hexagon, Target, Zap, Settings, Play, ArrowLeft, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useTelegram, type GameResult } from '@/hooks/useTelegram'
import { useSound } from '@/hooks/useSound'

// Цвета блоков с эффектами разрушения
const ALL_COLORS = [
  { bg: 'from-cyan-400 to-cyan-600', glow: '#22d3ee', name: 'cyber', effect: 'shatter' },
  { bg: 'from-orange-500 to-red-600', glow: '#f97316', name: 'renegade', effect: 'explode' },
  { bg: 'from-blue-500 to-indigo-600', glow: '#3b82f6', name: 'paragon', effect: 'melt' },
  { bg: 'from-violet-500 to-purple-600', glow: '#8b5cf6', name: 'biotic', effect: 'vortex' },
  { bg: 'from-emerald-400 to-teal-600', glow: '#10b981', name: 'tech', effect: 'glitch' },
] as const

// Размеры сетки
const GRID_SIZES = [
  { value: 6, label: '6×6', moves: 20 },
  { value: 8, label: '8×8', moves: 25 },
  { value: 10, label: '10×10', moves: 30 },
  { value: 12, label: '12×12', moves: 35 },
]

const COLOR_OPTIONS = [3, 4, 5]

type DestructionEffect = 'shatter' | 'explode' | 'melt' | 'vortex' | 'glitch'

type Cell = {
  id: number
  colorIndex: number
  isExploding: boolean
  isFalling: boolean
  destructionEffect?: DestructionEffect
}

type Particle = {
  id: number
  x: number
  y: number
  color: string
  type: DestructionEffect
  angle?: number
  delay?: number
}

type GameSettings = {
  gridSize: number
  colorCount: number
  maxMoves: number
}

interface ComboBlastGameProps {
  onBack: () => void
}

export default function ComboBlastGame({ onBack }: ComboBlastGameProps) {
  const { hapticImpact, hapticSuccess, hapticError, hapticSelection, sendData } = useTelegram()
  const { playSound, soundEnabled, setSoundEnabled, initAudio } = useSound()

  const [showSettings, setShowSettings] = useState(true)
  const [settings, setSettings] = useState<GameSettings>({
    gridSize: 8,
    colorCount: 5,
    maxMoves: 25,
  })

  const [grid, setGrid] = useState<(Cell | null)[][]>([])
  const [score, setScore] = useState(0)
  const [moves, setMoves] = useState(settings.maxMoves)
  const [combo, setCombo] = useState(0)
  const [particles, setParticles] = useState<Particle[]>([])
  const [gameOver, setGameOver] = useState(false)
  const [showCombo, setShowCombo] = useState(false)
  const [hoveredGroup, setHoveredGroup] = useState<Set<string>>(new Set())

  const COLORS = ALL_COLORS.slice(0, settings.colorCount)

  // Инициализация сетки
  const initGrid = useCallback(() => {
    const newGrid: (Cell | null)[][] = []
    let id = 0
    for (let row = 0; row < settings.gridSize; row++) {
      newGrid[row] = []
      for (let col = 0; col < settings.gridSize; col++) {
        newGrid[row][col] = {
          id: id++,
          colorIndex: Math.floor(Math.random() * settings.colorCount),
          isExploding: false,
          isFalling: false,
        }
      }
    }
    return newGrid
  }, [settings.gridSize, settings.colorCount])

  // Сброс игры
  const resetGame = useCallback(() => {
    setGrid(initGrid())
    setScore(0)
    setMoves(settings.maxMoves)
    setCombo(0)
    setGameOver(false)
    setParticles([])
    setHoveredGroup(new Set())
  }, [initGrid, settings.maxMoves])

  // Старт игры
  const startGame = () => {
    initAudio() // Инициализируем звук по клику пользователя
    hapticImpact('medium')
    playSound('click')
    setShowSettings(false)
    resetGame()
  }

  useEffect(() => {
    if (!showSettings) {
      resetGame()
    }
  }, [resetGame, showSettings])

  // Поиск связанных ячеек
  const findConnected = useCallback(
    (
      row: number,
      col: number,
      colorIndex: number,
      visited: Set<string>,
      currentGrid: (Cell | null)[][]
    ): [number, number][] => {
      const key = `${row}-${col}`
      if (
        row < 0 ||
        row >= settings.gridSize ||
        col < 0 ||
        col >= settings.gridSize ||
        visited.has(key) ||
        !currentGrid[row]?.[col] ||
        currentGrid[row][col]?.colorIndex !== colorIndex
      ) {
        return []
      }

      visited.add(key)
      const connected: [number, number][] = [[row, col]]

      connected.push(...findConnected(row - 1, col, colorIndex, visited, currentGrid))
      connected.push(...findConnected(row + 1, col, colorIndex, visited, currentGrid))
      connected.push(...findConnected(row, col - 1, colorIndex, visited, currentGrid))
      connected.push(...findConnected(row, col + 1, colorIndex, visited, currentGrid))

      return connected
    },
    [settings.gridSize]
  )

  // Подсветка при наведении
  const handleHover = (row: number, col: number) => {
    const cell = grid[row]?.[col]
    if (!cell || gameOver) {
      setHoveredGroup(new Set())
      return
    }
    const connected = findConnected(row, col, cell.colorIndex, new Set(), grid)
    if (connected.length >= 2) {
      setHoveredGroup(new Set(connected.map(([r, c]) => `${r}-${c}`)))
    } else {
      setHoveredGroup(new Set())
    }
  }

  // Создание частиц
  const createParticles = (row: number, col: number, colorIndex: number) => {
    const newParticles: Particle[] = []
    const cellSize = settings.gridSize > 10 ? 40 : settings.gridSize > 8 ? 44 : 48
    const baseX = col * (cellSize + 4) + cellSize / 2
    const baseY = row * (cellSize + 4) + cellSize / 2
    const effect = COLORS[colorIndex].effect as DestructionEffect

    switch (effect) {
      case 'shatter':
        for (let i = 0; i < 16; i++) {
          const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.3
          const distance = 40 + Math.random() * 60
          newParticles.push({
            id: Date.now() + Math.random(),
            x: baseX + Math.cos(angle) * distance,
            y: baseY + Math.sin(angle) * distance,
            color: COLORS[colorIndex].glow,
            type: 'shatter',
            angle: angle * (180 / Math.PI),
            delay: i * 20,
          })
        }
        break

      case 'explode':
        for (let i = 0; i < 24; i++) {
          const angle = (Math.PI * 2 * i) / 24
          const distance = 30 + Math.random() * 80
          newParticles.push({
            id: Date.now() + Math.random(),
            x: baseX + Math.cos(angle) * distance,
            y: baseY + Math.sin(angle) * distance,
            color: i % 3 === 0 ? '#fbbf24' : COLORS[colorIndex].glow,
            type: 'explode',
            angle: angle * (180 / Math.PI),
            delay: Math.random() * 100,
          })
        }
        break

      case 'melt':
        for (let i = 0; i < 12; i++) {
          const offsetX = (Math.random() - 0.5) * 30
          newParticles.push({
            id: Date.now() + Math.random(),
            x: baseX + offsetX,
            y: baseY + 40 + Math.random() * 60,
            color: COLORS[colorIndex].glow,
            type: 'melt',
            delay: i * 50,
          })
        }
        break

      case 'vortex':
        for (let i = 0; i < 20; i++) {
          const angle = (Math.PI * 2 * i) / 20
          newParticles.push({
            id: Date.now() + Math.random(),
            x: baseX,
            y: baseY,
            color: COLORS[colorIndex].glow,
            type: 'vortex',
            angle: angle * (180 / Math.PI),
            delay: i * 30,
          })
        }
        break

      case 'glitch':
        for (let i = 0; i < 14; i++) {
          newParticles.push({
            id: Date.now() + Math.random(),
            x: baseX + (Math.random() - 0.5) * 80,
            y: baseY + (Math.random() - 0.5) * 80,
            color: i % 2 === 0 ? COLORS[colorIndex].glow : '#fff',
            type: 'glitch',
            delay: Math.random() * 150,
          })
        }
        break
    }
    return newParticles
  }

  // Обработка клика
  const handleClick = (row: number, col: number) => {
    if (gameOver || moves <= 0) return

    const cell = grid[row]?.[col]
    if (!cell) return

    const connected = findConnected(row, col, cell.colorIndex, new Set(), grid)

    if (connected.length < 2) {
      hapticError()
      playSound('error')
      return
    }

    hapticImpact('light')
    playSound('pop')

    // Создаём частицы
    let allParticles: Particle[] = []
    connected.forEach(([r, c]) => {
      allParticles = [...allParticles, ...createParticles(r, c, cell.colorIndex)]
    })
    setParticles((prev) => [...prev, ...allParticles])

    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !allParticles.find((ap) => ap.id === p.id)))
    }, 1200)

    const effect = COLORS[cell.colorIndex].effect as DestructionEffect
    const newGrid = grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)))
    connected.forEach(([r, c]) => {
      if (newGrid[r][c]) {
        newGrid[r][c]!.isExploding = true
        newGrid[r][c]!.destructionEffect = effect
      }
    })
    setGrid(newGrid)
    setHoveredGroup(new Set())

    // Подсчёт очков
    const baseScore = connected.length * 10
    const comboMultiplier = Math.min(combo + 1, 5)
    const earnedScore = baseScore * comboMultiplier

    setScore((prev) => prev + earnedScore)
    setMoves((prev) => prev - 1)
    setCombo((prev) => Math.min(prev + 1, 5))

    if (connected.length >= 5) {
      hapticSuccess()
      playSound('bigCombo')
      setShowCombo(true)
      setTimeout(() => setShowCombo(false), 1000)
    } else if (connected.length >= 3) {
      playSound('combo')
    }

    // Падение блоков
    setTimeout(() => {
      const afterRemoval = newGrid.map((row) => row.map((cell) => (cell?.isExploding ? null : cell)))

      for (let col = 0; col < settings.gridSize; col++) {
        const column: (Cell | null)[] = []
        for (let row = settings.gridSize - 1; row >= 0; row--) {
          if (afterRemoval[row][col]) {
            column.push(afterRemoval[row][col])
          }
        }

        let newId = Date.now()
        while (column.length < settings.gridSize) {
          column.push({
            id: newId++,
            colorIndex: Math.floor(Math.random() * settings.colorCount),
            isExploding: false,
            isFalling: true,
          })
        }

        for (let row = 0; row < settings.gridSize; row++) {
          afterRemoval[settings.gridSize - 1 - row][col] = column[row]
        }
      }

      setGrid(afterRemoval)

      setTimeout(() => {
        setGrid((prev) => prev.map((row) => row.map((cell) => (cell ? { ...cell, isFalling: false } : null))))
      }, 300)
    }, 400)

    if (moves - 1 <= 0) {
      setTimeout(() => {
        setGameOver(true)
        playSound('gameOver')
      }, 500)
    }
  }

  // Сброс комбо
  useEffect(() => {
    if (combo > 0) {
      const timer = setTimeout(() => setCombo(0), 2000)
      return () => clearTimeout(timer)
    }
  }, [combo, score])

  // Отправка результата в Telegram
  const handleSendScore = () => {
    const result: GameResult = {
      game: 'combo-blast',
      score,
    }
    sendData(result)
  }

  // Получение класса анимации разрушения
  const getDestructionClass = (effect?: DestructionEffect) => {
    switch (effect) {
      case 'shatter': return 'animate-shatter'
      case 'explode': return 'animate-explode'
      case 'melt': return 'animate-melt'
      case 'vortex': return 'animate-vortex'
      case 'glitch': return 'animate-glitch'
      default: return 'scale-150 opacity-0'
    }
  }

  // Получение класса частицы
  const getParticleClass = (type: DestructionEffect) => {
    switch (type) {
      case 'shatter': return 'particle-shatter'
      case 'explode': return 'particle-explode'
      case 'melt': return 'particle-melt'
      case 'vortex': return 'particle-vortex'
      case 'glitch': return 'particle-glitch'
      default: return ''
    }
  }

  // Экран настроек
  if (showSettings) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
        {/* Фон */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-black to-black" />
        <div className="absolute inset-0 opacity-30">
          <div className="absolute top-0 left-1/4 w-px h-full bg-gradient-to-b from-transparent via-cyan-500 to-transparent animate-pulse" />
          <div className="absolute top-0 right-1/4 w-px h-full bg-gradient-to-b from-transparent via-cyan-500 to-transparent animate-pulse" style={{ animationDelay: '300ms' }} />
        </div>

        {/* Кнопка назад */}
        <Button
          onClick={onBack}
          variant="ghost"
          className="absolute top-4 left-4 z-20"
          color="cyan"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Назад
        </Button>

        <div className="relative z-10 flex flex-col items-center gap-8">
          {/* Заголовок */}
          <div className="relative">
            <div className="absolute -inset-4 bg-cyan-500/10 blur-2xl" />
            <div className="relative px-12 py-6 bg-black/70 border border-cyan-500/40 backdrop-blur-md">
              <div className="absolute -top-1 -left-1 w-6 h-6 border-l-2 border-t-2 border-cyan-400" />
              <div className="absolute -top-1 -right-1 w-6 h-6 border-r-2 border-t-2 border-cyan-400" />
              <div className="absolute -bottom-1 -left-1 w-6 h-6 border-l-2 border-b-2 border-cyan-400" />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 border-r-2 border-b-2 border-cyan-400" />

              <div className="flex flex-col items-center gap-2">
                <div className="flex items-center gap-4">
                  <Hexagon className="w-8 h-8 text-cyan-400 animate-pulse" strokeWidth={1.5} />
                  <h1 className="text-3xl font-black tracking-[0.15em] text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-cyan-400 uppercase">
                    Combo Blast
                  </h1>
                  <Hexagon className="w-8 h-8 text-cyan-400 animate-pulse" strokeWidth={1.5} />
                </div>
                <p className="text-cyan-400/60 text-xs tracking-[0.3em] uppercase">Настройка миссии</p>
              </div>
            </div>
          </div>

          {/* Панель настроек */}
          <div className="relative">
            <div className="absolute -inset-4 bg-cyan-500/5 blur-xl" />
            <div className="relative p-6 bg-black/70 border border-cyan-500/30 backdrop-blur-md min-w-[300px]">
              <div className="absolute -top-1 -left-1 w-4 h-4 border-l-2 border-t-2 border-cyan-400" />
              <div className="absolute -top-1 -right-1 w-4 h-4 border-r-2 border-t-2 border-cyan-400" />
              <div className="absolute -bottom-1 -left-1 w-4 h-4 border-l-2 border-b-2 border-cyan-400" />
              <div className="absolute -bottom-1 -right-1 w-4 h-4 border-r-2 border-b-2 border-cyan-400" />

              <div className="flex items-center gap-2 mb-6">
                <Settings className="w-5 h-5 text-cyan-400" />
                <span className="text-cyan-400 uppercase tracking-widest text-sm font-bold">Параметры</span>
              </div>

              {/* Размер сетки */}
              <div className="mb-6">
                <label className="block text-cyan-400/70 text-xs uppercase tracking-widest mb-3">Размер поля</label>
                <div className="grid grid-cols-4 gap-2">
                  {GRID_SIZES.map((size) => (
                    <button
                      key={size.value}
                      onClick={() => {
                        hapticSelection()
                        setSettings((s) => ({ ...s, gridSize: size.value, maxMoves: size.moves }))
                      }}
                      className={`
                        relative px-3 py-2 border transition-all uppercase tracking-wider text-sm font-bold
                        ${settings.gridSize === size.value
                          ? 'border-cyan-400 bg-cyan-400/20 text-cyan-300'
                          : 'border-cyan-500/30 text-cyan-400/60 hover:border-cyan-400/50 hover:text-cyan-400'
                        }
                      `}
                    >
                      {settings.gridSize === size.value && (
                        <div className="absolute inset-0 bg-cyan-400/10 animate-pulse" />
                      )}
                      <span className="relative">{size.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Количество цветов */}
              <div className="mb-6">
                <label className="block text-cyan-400/70 text-xs uppercase tracking-widest mb-3">Типы блоков</label>
                <div className="grid grid-cols-3 gap-2">
                  {COLOR_OPTIONS.map((count) => (
                    <button
                      key={count}
                      onClick={() => {
                        hapticSelection()
                        setSettings((s) => ({ ...s, colorCount: count }))
                      }}
                      className={`
                        relative px-4 py-3 border transition-all
                        ${settings.colorCount === count
                          ? 'border-cyan-400 bg-cyan-400/20'
                          : 'border-cyan-500/30 hover:border-cyan-400/50'
                        }
                      `}
                    >
                      {settings.colorCount === count && (
                        <div className="absolute inset-0 bg-cyan-400/10 animate-pulse" />
                      )}
                      <div className="relative flex items-center justify-center gap-1">
                        {ALL_COLORS.slice(0, count).map((color, i) => (
                          <div
                            key={i}
                            className={`w-4 h-4 rounded bg-gradient-to-br ${color.bg}`}
                            style={{ boxShadow: `0 0 8px ${color.glow}` }}
                          />
                        ))}
                      </div>
                      <span className={`relative block text-xs mt-2 uppercase tracking-wider ${
                        settings.colorCount === count ? 'text-cyan-300' : 'text-cyan-400/60'
                      }`}>
                        {count} типа
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Превью */}
              <div className="p-3 bg-black/50 border border-cyan-500/20 mb-6">
                <div className="flex justify-between text-xs uppercase tracking-wider">
                  <span className="text-cyan-400/60">Ходов</span>
                  <span className="text-orange-400 font-bold">{settings.maxMoves}</span>
                </div>
                <div className="flex justify-between text-xs uppercase tracking-wider mt-2">
                  <span className="text-cyan-400/60">Сложность</span>
                  <span className={`font-bold ${
                    settings.colorCount === 3 ? 'text-emerald-400' :
                    settings.colorCount === 4 ? 'text-orange-400' : 'text-red-400'
                  }`}>
                    {settings.colorCount === 3 ? 'Легко' : settings.colorCount === 4 ? 'Средне' : 'Сложно'}
                  </span>
                </div>
              </div>

              {/* Кнопка старта */}
              <Button onClick={startGame} className="w-full py-4" color="cyan">
                <Play className="w-5 h-5 mr-2" />
                Начать миссию
              </Button>
            </div>
          </div>
        </div>

        {/* Кнопка звука */}
        <button
          onClick={() => {
            initAudio()
            setSoundEnabled(!soundEnabled)
            playSound('click')
          }}
          className="absolute top-4 right-4 z-20 p-2 border border-cyan-500/40 bg-black/50 text-cyan-400 hover:bg-cyan-500/20 transition-colors"
        >
          {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
        </button>
      </div>
    )
  }

  // Игровой экран
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Фон */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-black to-black" />
      <div className="absolute inset-0 opacity-30">
        <div className="absolute top-0 left-1/4 w-px h-full bg-gradient-to-b from-transparent via-cyan-500 to-transparent animate-pulse" />
        <div className="absolute top-0 right-1/4 w-px h-full bg-gradient-to-b from-transparent via-cyan-500 to-transparent animate-pulse" style={{ animationDelay: '300ms' }} />
        <div className="absolute top-1/4 left-0 w-full h-px bg-gradient-to-r from-transparent via-cyan-500/60 to-transparent animate-pulse" style={{ animationDelay: '150ms' }} />
      </div>

      {/* Плавающие гексагоны */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(8)].map((_, i) => (
          <Hexagon
            key={i}
            className="absolute text-cyan-500/10 animate-float"
            style={{
              left: `${10 + i * 12}%`,
              top: `${20 + (i % 3) * 25}%`,
              width: `${30 + i * 5}px`,
              animationDelay: `${i * 0.5}s`,
              animationDuration: `${4 + i}s`,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 flex flex-col items-center gap-4">
        {/* Заголовок */}
        <div className="relative">
          <div className="absolute -inset-4 bg-cyan-500/10 blur-2xl" />
          <div className="relative px-8 py-4 bg-black/70 border border-cyan-500/40 backdrop-blur-md">
            <div className="absolute -top-1 -left-1 w-4 h-4 border-l-2 border-t-2 border-cyan-400" />
            <div className="absolute -top-1 -right-1 w-4 h-4 border-r-2 border-t-2 border-cyan-400" />
            <div className="absolute -bottom-1 -left-1 w-4 h-4 border-l-2 border-b-2 border-cyan-400" />
            <div className="absolute -bottom-1 -right-1 w-4 h-4 border-r-2 border-b-2 border-cyan-400" />

            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-3">
                <Hexagon className="w-6 h-6 text-cyan-400 animate-pulse" strokeWidth={1.5} />
                <h1 className="text-2xl font-black tracking-[0.15em] text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-cyan-400 uppercase">
                  Combo Blast
                </h1>
                <Hexagon className="w-6 h-6 text-cyan-400 animate-pulse" strokeWidth={1.5} />
              </div>
            </div>
          </div>
        </div>

        {/* Панель статистики */}
        <div className="relative">
          <div className="absolute -inset-2 bg-cyan-500/5 blur-xl" />
          <div className="relative flex gap-3 p-2 bg-black/50 border border-cyan-500/30 backdrop-blur-sm">
            <div className="absolute -top-0.5 -left-0.5 w-2 h-2 border-l border-t border-cyan-400" />
            <div className="absolute -top-0.5 -right-0.5 w-2 h-2 border-r border-t border-cyan-400" />
            <div className="absolute -bottom-0.5 -left-0.5 w-2 h-2 border-l border-b border-cyan-400" />
            <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 border-r border-b border-cyan-400" />

            {/* Очки */}
            <div className="relative px-4 py-2 bg-black/60 border border-cyan-500/40">
              <div className="text-[10px] text-cyan-400/60 uppercase tracking-widest mb-1">Очки</div>
              <div className="text-2xl font-black text-cyan-400 font-mono tabular-nums">
                {score.toLocaleString().padStart(6, '0')}
              </div>
            </div>

            <div className="w-px bg-gradient-to-b from-transparent via-cyan-500/50 to-transparent" />

            {/* Ходы */}
            <div className="relative px-4 py-2 bg-black/60 border border-orange-500/40">
              <div className="text-[10px] text-orange-400/60 uppercase tracking-widest mb-1">Ходы</div>
              <div className="text-2xl font-black text-orange-400 font-mono">{moves}</div>
            </div>

            {/* Комбо */}
            {combo > 1 && (
              <>
                <div className="w-px bg-gradient-to-b from-transparent via-violet-500/50 to-transparent" />
                <div className="relative px-3 py-2 bg-gradient-to-r from-violet-600/30 to-purple-600/30 border border-violet-500/50 animate-pulse">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-violet-300" />
                    <span className="text-xl font-black text-white">x{combo}</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Игровое поле */}
        <div className="relative">
          <div className="absolute -inset-8 bg-cyan-500/5 blur-3xl" />
          <div className="absolute -inset-4 bg-cyan-500/10 blur-xl rounded-lg" />

          <div className="relative p-2 bg-gradient-to-b from-cyan-900/30 to-black/50 border border-cyan-500/20 rounded-lg">
            <div className="absolute -top-2 -left-2 w-6 h-6 border-l-2 border-t-2 border-cyan-400" />
            <div className="absolute -top-2 -right-2 w-6 h-6 border-r-2 border-t-2 border-cyan-400" />
            <div className="absolute -bottom-2 -left-2 w-6 h-6 border-l-2 border-b-2 border-cyan-400" />
            <div className="absolute -bottom-2 -right-2 w-6 h-6 border-r-2 border-b-2 border-cyan-400" />

            <div className="relative p-3 bg-black/80 backdrop-blur-sm border border-cyan-500/30 rounded-md">
              {/* Частицы */}
              {particles.map((p) => (
                <div
                  key={p.id}
                  className={`absolute pointer-events-none ${getParticleClass(p.type)}`}
                  style={{
                    left: p.x,
                    top: p.y,
                    backgroundColor: p.color,
                    boxShadow: `0 0 15px ${p.color}, 0 0 30px ${p.color}`,
                    animationDelay: `${p.delay || 0}ms`,
                    '--particle-angle': `${p.angle || 0}deg`,
                  } as React.CSSProperties}
                />
              ))}

              {/* Комбо оверлей */}
              {showCombo && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                  <div className="relative">
                    <div className="absolute -inset-8 bg-cyan-500/30 blur-3xl animate-ping" />
                    <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-cyan-400 animate-pulse tracking-widest">
                      CRITICAL HIT
                    </span>
                  </div>
                </div>
              )}

              {/* Сетка */}
              <div
                className="grid gap-1"
                style={{ gridTemplateColumns: `repeat(${settings.gridSize}, 1fr)` }}
              >
                {grid.map((row, rowIndex) =>
                  row.map((cell, colIndex) => {
                    const isHovered = hoveredGroup.has(`${rowIndex}-${colIndex}`)
                    const cellSize = settings.gridSize >= 12 ? 'w-7 h-7' :
                                     settings.gridSize >= 10 ? 'w-8 h-8' : 'w-10 h-10'
                    return (
                      <button
                        key={`${rowIndex}-${colIndex}-${cell?.id}`}
                        onClick={() => handleClick(rowIndex, colIndex)}
                        onMouseEnter={() => handleHover(rowIndex, colIndex)}
                        onMouseLeave={() => setHoveredGroup(new Set())}
                        onTouchStart={() => handleHover(rowIndex, colIndex)}
                        disabled={!cell || gameOver}
                        className={`
                          relative ${cellSize} transition-all duration-200
                          ${cell?.isExploding ? getDestructionClass(cell.destructionEffect) : ''}
                          ${cell?.isFalling ? 'animate-fall' : ''}
                          ${cell && !gameOver ? 'cursor-pointer active:scale-95' : 'cursor-not-allowed'}
                          ${isHovered ? 'scale-110 z-10' : ''}
                        `}
                      >
                        {cell && (
                          <>
                            <div
                              className={`absolute inset-0 rounded-lg blur-md transition-opacity ${isHovered ? 'opacity-80' : 'opacity-40'}`}
                              style={{ backgroundColor: COLORS[cell.colorIndex].glow }}
                            />
                            <div
                              className={`
                                relative w-full h-full rounded-lg bg-gradient-to-br ${COLORS[cell.colorIndex].bg}
                                border border-white/20 overflow-hidden
                                ${isHovered ? 'border-white/60' : ''}
                              `}
                            >
                              <div className="absolute inset-0.5 rounded-md bg-gradient-to-br from-white/30 via-transparent to-transparent" />
                              <div className="absolute inset-0 flex items-center justify-center">
                                <Hexagon className="w-4 h-4 text-white/40" strokeWidth={1} />
                              </div>
                            </div>
                          </>
                        )}
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Game Over */}
        {gameOver && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="relative">
              <div className="absolute -inset-8 bg-cyan-500/20 blur-3xl" />
              <div className="relative p-8 bg-black/90 border border-cyan-500/50 rounded-lg text-center">
                <div className="absolute top-0 left-0 w-4 h-4 border-l-2 border-t-2 border-cyan-400" />
                <div className="absolute top-0 right-0 w-4 h-4 border-r-2 border-t-2 border-cyan-400" />
                <div className="absolute bottom-0 left-0 w-4 h-4 border-l-2 border-b-2 border-cyan-400" />
                <div className="absolute bottom-0 right-0 w-4 h-4 border-r-2 border-b-2 border-cyan-400" />

                <Target className="w-12 h-12 text-cyan-400 mx-auto mb-4" />
                <h2 className="text-2xl font-black text-white tracking-widest mb-2">МИССИЯ ЗАВЕРШЕНА</h2>
                <div className="text-[10px] text-cyan-400/60 uppercase tracking-widest mb-4">Финальный счёт</div>
                <p className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-white mb-6 font-mono">
                  {score.toLocaleString()}
                </p>
                <div className="flex gap-3 flex-wrap justify-center">
                  <Button onClick={resetGame} color="cyan">
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Ещё раз
                  </Button>
                  <Button onClick={() => setShowSettings(true)} variant="outline" color="cyan">
                    <Settings className="w-4 h-4 mr-2" />
                    Настройки
                  </Button>
                  <Button onClick={handleSendScore} variant="outline" color="emerald">
                    Сохранить
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Кнопки управления */}
        {!gameOver && (
          <div className="flex gap-3">
            <Button variant="outline" onClick={resetGame} color="cyan">
              <RotateCcw className="w-4 h-4 mr-2" />
              Заново
            </Button>
            <Button variant="outline" onClick={() => setShowSettings(true)} color="orange">
              <Settings className="w-4 h-4 mr-2" />
              Настройки
            </Button>
          </div>
        )}

        {/* Инструкция */}
        <p className="text-cyan-400/50 text-xs text-center max-w-sm tracking-wide uppercase">
          Нажимай на группы из 2+ одинаковых блоков
        </p>
      </div>

      {/* Кнопка назад */}
      <Button
        onClick={onBack}
        variant="ghost"
        className="absolute top-4 left-4 z-20"
        color="cyan"
      >
        <ArrowLeft className="w-5 h-5 mr-2" />
        Назад
      </Button>

      {/* Кнопка звука */}
      <button
        onClick={() => {
          setSoundEnabled(!soundEnabled)
          playSound('click')
        }}
        className="absolute top-4 right-4 z-20 p-2 border border-cyan-500/40 bg-black/50 text-cyan-400 hover:bg-cyan-500/20 transition-colors"
      >
        {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
      </button>
    </div>
  )
}
