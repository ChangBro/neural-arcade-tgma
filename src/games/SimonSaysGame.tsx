import { type FC, useState, useEffect, useCallback, useRef } from 'react'
import { useTelegram } from '@/hooks/useTelegram'

interface SimonSaysGameProps {
  onBack: () => void
}

type GameState = 'menu' | 'showing' | 'playing' | 'gameover'

// Цвета кнопок
const COLORS = [
  { id: 0, name: 'cyan', bg: 'bg-cyan-500', active: 'bg-cyan-300', border: 'border-cyan-400', shadow: 'shadow-cyan-500/50' },
  { id: 1, name: 'pink', bg: 'bg-pink-500', active: 'bg-pink-300', border: 'border-pink-400', shadow: 'shadow-pink-500/50' },
  { id: 2, name: 'yellow', bg: 'bg-yellow-500', active: 'bg-yellow-300', border: 'border-yellow-400', shadow: 'shadow-yellow-500/50' },
  { id: 3, name: 'green', bg: 'bg-green-500', active: 'bg-green-300', border: 'border-green-400', shadow: 'shadow-green-500/50' },
]

/**
 * Simon Says — Запомни последовательность
 * Повторяй за компьютером
 */
export const SimonSaysGame: FC<SimonSaysGameProps> = ({ onBack }) => {
  const [gameState, setGameState] = useState<GameState>('menu')
  const [sequence, setSequence] = useState<number[]>([])
  const [playerIndex, setPlayerIndex] = useState(0)
  const [activeColor, setActiveColor] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [highScore, setHighScore] = useState(0)
  const [speed, setSpeed] = useState(800) // мс между показами

  const timeoutRef = useRef<number | null>(null)
  const { hapticImpact, hapticSuccess, hapticError } = useTelegram()

  // Загрузка рекорда
  useEffect(() => {
    const saved = localStorage.getItem('simonsays_highscore')
    if (saved) setHighScore(parseInt(saved))
  }, [])

  // Очистка таймаутов
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  // Показ последовательности
  const showSequence = useCallback((seq: number[]) => {
    setGameState('showing')
    let i = 0

    const show = () => {
      if (i < seq.length) {
        setActiveColor(seq[i])
        hapticImpact('light')

        timeoutRef.current = window.setTimeout(() => {
          setActiveColor(null)

          timeoutRef.current = window.setTimeout(() => {
            i++
            show()
          }, speed * 0.3)
        }, speed * 0.7)
      } else {
        setGameState('playing')
        setPlayerIndex(0)
      }
    }

    // Начинаем показ с небольшой задержкой
    timeoutRef.current = window.setTimeout(show, 500)
  }, [speed, hapticImpact])

  // Добавление нового цвета и показ
  const addToSequence = useCallback(() => {
    const newColor = Math.floor(Math.random() * 4)
    const newSequence = [...sequence, newColor]
    setSequence(newSequence)
    showSequence(newSequence)
  }, [sequence, showSequence])

  // Старт игры
  const startGame = () => {
    hapticImpact('medium')
    setSequence([])
    setScore(0)
    setSpeed(800)
    setPlayerIndex(0)

    // Начинаем с одного цвета
    const firstColor = Math.floor(Math.random() * 4)
    const initialSequence = [firstColor]
    setSequence(initialSequence)

    // Небольшая задержка перед показом
    timeoutRef.current = window.setTimeout(() => {
      showSequence(initialSequence)
    }, 500)
  }

  // Клик игрока
  const handleColorClick = (colorId: number) => {
    if (gameState !== 'playing') return

    // Подсветка
    setActiveColor(colorId)
    hapticImpact('light')

    setTimeout(() => setActiveColor(null), 200)

    // Проверка
    if (colorId === sequence[playerIndex]) {
      // Правильно
      if (playerIndex === sequence.length - 1) {
        // Вся последовательность верна
        hapticSuccess()
        const newScore = score + 1
        setScore(newScore)

        // Увеличиваем скорость каждые 5 уровней
        if (newScore % 5 === 0 && speed > 300) {
          setSpeed(s => Math.max(300, s - 50))
        }

        // Добавляем новый цвет
        timeoutRef.current = window.setTimeout(() => {
          addToSequence()
        }, 800)
      } else {
        // Продолжаем
        setPlayerIndex(i => i + 1)
      }
    } else {
      // Ошибка
      hapticError()
      setGameState('gameover')

      // Сохраняем рекорд
      if (score > highScore) {
        setHighScore(score)
        localStorage.setItem('simonsays_highscore', score.toString())
      }
    }
  }

  return (
    <div className="min-h-screen bg-black p-4 flex flex-col">
      {/* Шапка */}
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => {
            hapticImpact('light')
            if (timeoutRef.current) clearTimeout(timeoutRef.current)
            if (gameState === 'menu' || gameState === 'gameover') {
              onBack()
            } else {
              setGameState('menu')
            }
          }}
          className="w-10 h-10 rounded-lg bg-indigo-500/20 border border-indigo-500/50
                     flex items-center justify-center text-indigo-400"
        >
          ←
        </button>
        <h1 className="text-xl font-cyber font-bold text-indigo-400 tracking-wider">
          SIMON SAYS
        </h1>
        <div className="w-10" />
      </div>

      {/* Меню */}
      {gameState === 'menu' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="text-6xl mb-4">🧠</div>

          <div className="text-center mb-4">
            <p className="text-indigo-400/60 text-sm font-mono mb-2">
              ЗАПОМНИ ПОСЛЕДОВАТЕЛЬНОСТЬ
            </p>
            <p className="text-indigo-400/40 text-xs font-mono">
              Повторяй за компьютером
            </p>
          </div>

          {/* Превью кнопок */}
          <div className="grid grid-cols-2 gap-2 mb-6">
            {COLORS.map(color => (
              <div
                key={color.id}
                className={`w-12 h-12 rounded-lg ${color.bg} opacity-60`}
              />
            ))}
          </div>

          {highScore > 0 && (
            <div className="text-yellow-400 font-mono text-sm mb-4">
              🏆 РЕКОРД: {highScore}
            </div>
          )}

          <button
            onClick={startGame}
            className="px-8 py-3 bg-indigo-500/20 border border-indigo-500 rounded-lg
                       text-indigo-400 font-cyber font-bold tracking-wider
                       hover:bg-indigo-500/30 active:scale-95 transition-all"
          >
            НАЧАТЬ
          </button>
        </div>
      )}

      {/* Игра */}
      {(gameState === 'showing' || gameState === 'playing') && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          {/* Статус */}
          <div className="text-center">
            <div className="text-indigo-400 font-mono text-sm mb-1">
              УРОВЕНЬ
            </div>
            <div className="text-3xl font-cyber font-bold text-white">
              {sequence.length}
            </div>
          </div>

          {/* Подсказка */}
          <div className={`text-sm font-mono ${
            gameState === 'showing' ? 'text-yellow-400' : 'text-green-400'
          }`}>
            {gameState === 'showing' ? '👀 СМОТРИ...' : '👆 ТВОЙ ХОД!'}
          </div>

          {/* Игровое поле */}
          <div className="grid grid-cols-2 gap-3">
            {COLORS.map(color => {
              const isActive = activeColor === color.id

              return (
                <button
                  key={color.id}
                  onClick={() => handleColorClick(color.id)}
                  disabled={gameState === 'showing'}
                  className={`
                    w-28 h-28 rounded-xl border-2 ${color.border}
                    transition-all duration-100
                    ${isActive
                      ? `${color.active} scale-95 shadow-lg ${color.shadow}`
                      : `${color.bg} opacity-70 hover:opacity-90`
                    }
                    ${gameState === 'showing' ? 'cursor-default' : 'active:scale-95'}
                  `}
                />
              )
            })}
          </div>

          {/* Прогресс */}
          {gameState === 'playing' && (
            <div className="flex gap-1 mt-4">
              {sequence.map((_, i) => (
                <div
                  key={i}
                  className={`w-2 h-2 rounded-full ${
                    i < playerIndex ? 'bg-green-400' : 'bg-gray-600'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Рекорд */}
          <div className="text-gray-500 font-mono text-xs mt-2">
            🏆 Рекорд: {highScore}
          </div>
        </div>
      )}

      {/* Game Over */}
      {gameState === 'gameover' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <div className="text-6xl mb-4">💀</div>

          <h2 className="text-2xl font-cyber font-bold text-red-400">GAME OVER</h2>

          <div className="text-center">
            <div className="text-indigo-400 font-mono mb-2">
              Уровень: <span className="text-yellow-400">{sequence.length}</span>
            </div>
            <div className="text-indigo-400 font-mono">
              Очков: <span className="text-cyan-400">{score}</span>
            </div>
            {score > 0 && score === highScore && (
              <div className="text-yellow-400 font-mono text-sm mt-2 animate-pulse">
                🏆 НОВЫЙ РЕКОРД!
              </div>
            )}
          </div>

          <div className="flex gap-4 mt-4">
            <button
              onClick={startGame}
              className="px-6 py-2 bg-indigo-500/20 border border-indigo-500 rounded-lg
                         text-indigo-400 font-mono hover:bg-indigo-500/30 active:scale-95"
            >
              ЕЩЁ РАЗ
            </button>
            <button
              onClick={onBack}
              className="px-6 py-2 bg-gray-500/20 border border-gray-500 rounded-lg
                         text-gray-400 font-mono hover:bg-gray-500/30 active:scale-95"
            >
              ВЫХОД
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default SimonSaysGame
