import { useState, useEffect } from 'react'
import { Hexagon, Clock, Zap, Rocket, Terminal, Palette, Layers, Ghost, Link, Grid3X3, Brain, Hash } from 'lucide-react'
import ComboBlastGame from '@/games/ComboBlastGame'
import ChronoStasisGame from '@/games/ChronoStasisGame'
import NeonDropGame from '@/games/NeonDropGame'
import SpaceGalaxyGame from '@/games/SpaceGalaxyGame'
import SchulteMatrixGame from '@/games/SchulteMatrixGame'
import ColorSwitchGame from '@/games/ColorSwitchGame'
import StackTowerGame from '@/games/StackTowerGame'
import NeonPacmanGame from '@/games/NeonPacmanGame'
import FlowConnectGame from '@/games/FlowConnectGame'
import SlidingPuzzleGame from '@/games/SlidingPuzzleGame'
import TicTacToeGame from '@/games/TicTacToeGame'
import SimonSaysGame from '@/games/SimonSaysGame'
import { useTelegram } from '@/hooks/useTelegram'

type GameMode = 'menu' | 'combo-blast' | 'chrono-stasis' | 'neon-drop' | 'space-galaxy' | 'schulte-matrix' | 'color-switch' | 'stack-tower' | 'neon-pacman' | 'flow-connect' | 'sliding-puzzle' | 'tic-tac-toe' | 'simon-says'

// Конфигурация игр
const GAMES = [
  {
    id: 'combo-blast' as GameMode,
    name: 'Combo Blast',
    description: 'Соединяй и взрывай',
    icon: Hexagon,
    color: 'cyan',
    gradient: 'from-cyan-500 to-cyan-600',
  },
  {
    id: 'space-galaxy' as GameMode,
    name: '2048 Galaxy',
    description: 'Космический пазл',
    icon: Rocket,
    color: 'purple',
    gradient: 'from-purple-500 to-purple-600',
  },
  {
    id: 'schulte-matrix' as GameMode,
    name: 'Schulte Matrix',
    description: 'Хакерский тренажёр',
    icon: Terminal,
    color: 'green',
    gradient: 'from-green-500 to-green-600',
  },
  {
    id: 'color-switch' as GameMode,
    name: 'Color Switch',
    description: 'Проходи через цвет',
    icon: Palette,
    color: 'pink',
    gradient: 'from-pink-500 to-pink-600',
  },
  {
    id: 'stack-tower' as GameMode,
    name: 'Stack Tower',
    description: 'Строй башню',
    icon: Layers,
    color: 'rose',
    gradient: 'from-rose-400 to-rose-500',
  },
  {
    id: 'neon-drop' as GameMode,
    name: 'Neon Drop',
    description: 'Лови падающие блоки',
    icon: Zap,
    color: 'violet',
    gradient: 'from-violet-500 to-violet-600',
  },
  {
    id: 'chrono-stasis' as GameMode,
    name: 'Chrono Stasis',
    description: 'Останови на 1.000с',
    icon: Clock,
    color: 'orange',
    gradient: 'from-orange-500 to-orange-600',
  },
  {
    id: 'neon-pacman' as GameMode,
    name: 'Neon Pacman',
    description: 'Собирай data-точки',
    icon: Ghost,
    color: 'cyan',
    gradient: 'from-cyan-400 to-teal-500',
  },
  {
    id: 'flow-connect' as GameMode,
    name: 'Flow Connect',
    description: 'Соедини точки',
    icon: Link,
    color: 'violet',
    gradient: 'from-violet-500 to-purple-600',
  },
  {
    id: 'sliding-puzzle' as GameMode,
    name: 'Sliding Puzzle',
    description: 'Пятнашки',
    icon: Grid3X3,
    color: 'amber',
    gradient: 'from-amber-500 to-amber-600',
  },
  {
    id: 'tic-tac-toe' as GameMode,
    name: 'Tic Tac Toe',
    description: 'Крестики-нолики',
    icon: Hash,
    color: 'purple',
    gradient: 'from-purple-400 to-purple-600',
  },
  {
    id: 'simon-says' as GameMode,
    name: 'Simon Says',
    description: 'Запомни цвета',
    icon: Brain,
    color: 'indigo',
    gradient: 'from-indigo-500 to-indigo-600',
  },
]

export default function App() {
  const { isReady, user, hapticImpact, showBackButton, hideBackButton } = useTelegram()
  const [gameMode, setGameMode] = useState<GameMode>('menu')

  // Управление кнопкой "Назад" в Telegram
  useEffect(() => {
    if (gameMode !== 'menu') {
      showBackButton(() => {
        hapticImpact('light')
        setGameMode('menu')
      })
    } else {
      hideBackButton()
    }
  }, [gameMode, showBackButton, hideBackButton, hapticImpact])

  // Экран загрузки
  if (!isReady) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-3 animate-pulse-glow">⚡</div>
          <div className="text-cyan-400 font-cyber text-sm tracking-widest">
            LOADING...
          </div>
        </div>
      </div>
    )
  }

  // Рендер игр
  if (gameMode === 'combo-blast') return <ComboBlastGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'chrono-stasis') return <ChronoStasisGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'neon-drop') return <NeonDropGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'space-galaxy') return <SpaceGalaxyGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'schulte-matrix') return <SchulteMatrixGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'color-switch') return <ColorSwitchGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'stack-tower') return <StackTowerGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'neon-pacman') return <NeonPacmanGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'flow-connect') return <FlowConnectGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'sliding-puzzle') return <SlidingPuzzleGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'tic-tac-toe') return <TicTacToeGame onBack={() => setGameMode('menu')} />
  if (gameMode === 'simon-says') return <SimonSaysGame onBack={() => setGameMode('menu')} />

  // Главное меню
  return (
    <main className="h-screen h-[100dvh] bg-black flex flex-col p-4 relative overflow-hidden">
      {/* Фоновые линии — статичные, лёгкие */}
      <div className="absolute inset-0 pointer-events-none opacity-20">
        <div className="absolute top-0 left-1/4 w-px h-full bg-gradient-to-b from-transparent via-cyan-500 to-transparent" />
        <div className="absolute top-0 right-1/4 w-px h-full bg-gradient-to-b from-transparent via-cyan-500 to-transparent" />
        <div className="absolute top-0 left-1/2 w-px h-full bg-gradient-to-b from-transparent via-orange-500/50 to-transparent" />
      </div>

      {/* Приветствие */}
      {user && (
        <div className="text-center mb-2 relative z-10">
          <span className="text-cyan-400/60 text-xs uppercase tracking-widest font-mono">
            {user.first_name}
          </span>
        </div>
      )}

      {/* Заголовок */}
      <header className="relative z-10 mb-4">
        <div className="relative px-6 py-4 bg-black/70 border border-cyan-500/30 mx-auto max-w-xs">
          {/* Углы */}
          <div className="absolute -top-1 -left-1 w-4 h-4 border-l-2 border-t-2 border-cyan-400" />
          <div className="absolute -top-1 -right-1 w-4 h-4 border-r-2 border-t-2 border-cyan-400" />
          <div className="absolute -bottom-1 -left-1 w-4 h-4 border-l-2 border-b-2 border-cyan-400" />
          <div className="absolute -bottom-1 -right-1 w-4 h-4 border-r-2 border-b-2 border-cyan-400" />

          {/* Линии сверху и снизу */}
          <div className="absolute top-0 left-6 right-6 h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
          <div className="absolute bottom-0 left-6 right-6 h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />

          <h1 className="text-2xl font-cyber font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-cyan-400 uppercase text-center">
            Neural Arcade
          </h1>
          <p className="text-cyan-400/50 text-xs tracking-widest uppercase text-center mt-1 font-mono">
            12 игр • 6 стилей
          </p>
        </div>
      </header>

      {/* Список игр — скролл работает! */}
      <div className="flex-1 min-h-0 overflow-y-auto relative z-10 -mx-1 px-1 overscroll-contain">
        <div className="grid grid-cols-1 gap-2 max-w-sm mx-auto pb-6">
          {GAMES.map((game, index) => {
            const Icon = game.icon

            return (
              <button
                key={game.id}
                onClick={() => {
                  hapticImpact('medium')
                  setGameMode(game.id)
                }}
                className={`
                  group relative p-3 bg-black/60 border border-${game.color}-500/30
                  hover:border-${game.color}-400/60 transition-all duration-200
                  active:scale-[0.98] animate-fade-in
                `}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                {/* Hover glow — лёгкий */}
                <div className={`
                  absolute inset-0 bg-${game.color}-500/5 opacity-0
                  group-hover:opacity-100 transition-opacity duration-200
                `} />

                {/* Контент */}
                <div className="relative flex items-center gap-3">
                  {/* Иконка */}
                  <div className={`
                    p-2 rounded bg-gradient-to-br ${game.gradient}
                    shadow-lg shadow-${game.color}-500/20
                  `}>
                    <Icon className="w-5 h-5 text-white" strokeWidth={2} />
                  </div>

                  {/* Текст */}
                  <div className="flex-1 text-left">
                    <h2 className={`text-sm font-cyber font-bold text-${game.color}-400 uppercase tracking-wide`}>
                      {game.name}
                    </h2>
                    <p className="text-white/40 text-xs font-mono mt-0.5">
                      {game.description}
                    </p>
                  </div>

                  {/* Стрелка */}
                  <div className={`text-${game.color}-400/40 group-hover:text-${game.color}-400 transition-colors`}>
                    →
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Футер */}
      <footer className="text-center pt-2 relative z-10">
        <p className="text-cyan-400/30 text-xs uppercase tracking-widest font-mono">
          v2.0 • Neural Interface
        </p>
      </footer>
    </main>
  )
}
