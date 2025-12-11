// Stack Tower - складывай блоки ровно в стиле Monument Valley
// Стиль: пастельные градиенты, изометрия, мягкие тени

import { useState, useEffect, useCallback, useRef } from 'react'
import { useTelegram } from '@/hooks/useTelegram'

interface StackTowerGameProps {
  onBack: () => void
}

interface Block {
  id: number
  x: number
  width: number
  color: string
  shadowColor: string
  perfect: boolean
}

// Пастельные градиенты в стиле Monument Valley
const PASTEL_COLORS = [
  { main: '#FFB5BA', shadow: '#E89CA2' }, // Розовый
  { main: '#FFD4B5', shadow: '#E8BCA0' }, // Персиковый
  { main: '#FFF0B5', shadow: '#E8D8A0' }, // Лимонный
  { main: '#D4FFB5', shadow: '#BCE8A0' }, // Мятный
  { main: '#B5FFF0', shadow: '#A0E8D8' }, // Бирюзовый
  { main: '#B5D4FF', shadow: '#A0BCE8' }, // Голубой
  { main: '#D4B5FF', shadow: '#BCA0E8' }, // Лавандовый
  { main: '#FFB5E0', shadow: '#E8A0C8' }, // Розовый
]

export default function StackTowerGame({ onBack }: StackTowerGameProps) {
  const { hapticImpact, hapticSuccess, hapticError, sendData } = useTelegram()

  // Игровые параметры
  const BLOCK_HEIGHT = 25
  const INITIAL_WIDTH = 200
  const PERFECT_THRESHOLD = 5 // Допуск для "perfect"
  const BASE_SPEED = 3
  const MAX_SPEED = 8

  // Состояние игры
  const [gameStarted, setGameStarted] = useState(false)
  const [gameOver, setGameOver] = useState(false)
  const [score, setScore] = useState(0)
  const [bestScore, setBestScore] = useState(0)
  const [combo, setCombo] = useState(0)

  // Башня
  const [blocks, setBlocks] = useState<Block[]>([])
  const [currentBlock, setCurrentBlock] = useState<Block | null>(null)
  const [movingRight, setMovingRight] = useState(true)
  const [speed, setSpeed] = useState(BASE_SPEED)

  // Анимации
  const [showPerfect, setShowPerfect] = useState(false)
  const [cameraOffset, setCameraOffset] = useState(0)
  const [fallingPieces, setFallingPieces] = useState<{ id: number; x: number; y: number; width: number; color: string; side: 'left' | 'right' }[]>([])

  // Refs
  const gameLoopRef = useRef<number | null>(null)
  const blockIdRef = useRef(0)

  // Загрузка лучшего результата
  useEffect(() => {
    const saved = localStorage.getItem('stacktower_best')
    if (saved) setBestScore(parseInt(saved))
  }, [])

  // Получить цвет для уровня
  const getColorForLevel = (level: number) => {
    return PASTEL_COLORS[level % PASTEL_COLORS.length]
  }

  // Инициализация игры
  const initGame = useCallback(() => {
    const baseColors = getColorForLevel(0)
    const baseBlock: Block = {
      id: blockIdRef.current++,
      x: 187.5 - INITIAL_WIDTH / 2,
      width: INITIAL_WIDTH,
      color: baseColors.main,
      shadowColor: baseColors.shadow,
      perfect: false,
    }

    // Первый блок для башни (уровень 1)
    const firstBlockColors = getColorForLevel(1)
    const firstBlock: Block = {
      id: blockIdRef.current++,
      x: -INITIAL_WIDTH, // Начинаем слева
      width: INITIAL_WIDTH,
      color: firstBlockColors.main,
      shadowColor: firstBlockColors.shadow,
      perfect: false,
    }

    setBlocks([baseBlock])
    setCurrentBlock(firstBlock)
    setScore(0)
    setCombo(0)
    setGameOver(false)
    setGameStarted(false)
    setMovingRight(true)
    setSpeed(BASE_SPEED)
    setCameraOffset(0)
    setFallingPieces([])
    hapticImpact('medium')
  }, [hapticImpact])

  // Игровой цикл - движение блока
  useEffect(() => {
    if (!gameStarted || gameOver || !currentBlock) return

    const moveBlock = () => {
      setCurrentBlock(prev => {
        if (!prev) return null

        let newX = prev.x + (movingRight ? speed : -speed)

        // Отражение от краёв
        if (newX + prev.width > 375) {
          setMovingRight(false)
          newX = 375 - prev.width
        } else if (newX < 0) {
          setMovingRight(true)
          newX = 0
        }

        return { ...prev, x: newX }
      })

      gameLoopRef.current = requestAnimationFrame(moveBlock)
    }

    gameLoopRef.current = requestAnimationFrame(moveBlock)

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current)
      }
    }
  }, [gameStarted, gameOver, currentBlock, movingRight, speed])

  // Поставить блок
  const placeBlock = useCallback(() => {
    if (gameOver || !currentBlock) return

    if (!gameStarted) {
      setGameStarted(true)
    }

    const lastBlock = blocks[blocks.length - 1]
    const currentX = currentBlock.x
    const currentWidth = currentBlock.width

    // Вычисляем перекрытие
    const overlapStart = Math.max(lastBlock.x, currentX)
    const overlapEnd = Math.min(lastBlock.x + lastBlock.width, currentX + currentWidth)
    const overlapWidth = overlapEnd - overlapStart

    if (overlapWidth <= 0) {
      // Промах - Game Over
      setGameOver(true)
      hapticError()

      // Блок падает
      setFallingPieces(prev => [...prev, {
        id: blockIdRef.current++,
        x: currentX,
        y: 0,
        width: currentWidth,
        color: currentBlock.color,
        side: currentX < lastBlock.x ? 'left' : 'right',
      }])

      // Сохраняем лучший результат
      if (score > bestScore) {
        setBestScore(score)
        localStorage.setItem('stacktower_best', score.toString())
      }
      return
    }

    // Проверка на Perfect
    const isPerfect = Math.abs(currentX - lastBlock.x) <= PERFECT_THRESHOLD &&
                      Math.abs(currentWidth - lastBlock.width) <= PERFECT_THRESHOLD

    // Создаём отрезанную часть (если не perfect)
    if (!isPerfect) {
      const leftCut = currentX < lastBlock.x
      const cutWidth = currentWidth - overlapWidth

      if (cutWidth > 0) {
        setFallingPieces(prev => [...prev, {
          id: blockIdRef.current++,
          x: leftCut ? currentX : overlapEnd,
          y: 0,
          width: cutWidth,
          color: currentBlock.color,
          side: leftCut ? 'left' : 'right',
        }])
      }

      setCombo(0)
      hapticImpact('medium')
    } else {
      // Perfect!
      setCombo(prev => prev + 1)
      setShowPerfect(true)
      setTimeout(() => setShowPerfect(false), 500)
      hapticSuccess()
    }

    // Добавляем блок в башню
    const newBlock: Block = {
      id: blockIdRef.current++,
      x: overlapStart,
      width: isPerfect ? lastBlock.width : overlapWidth,
      color: currentBlock.color,
      shadowColor: currentBlock.shadowColor,
      perfect: isPerfect,
    }

    setBlocks(prev => [...prev, newBlock])
    setScore(prev => prev + 1 + (isPerfect ? combo : 0))

    // Поднимаем камеру
    setCameraOffset(prev => prev + BLOCK_HEIGHT)

    // Увеличиваем скорость
    setSpeed(Math.min(BASE_SPEED + blocks.length * 0.2, MAX_SPEED))

    // Создаём следующий блок
    const nextWidth = isPerfect ? lastBlock.width : overlapWidth
    const nextMovingRight = !movingRight
    setMovingRight(nextMovingRight)

    const nextColors = getColorForLevel(blocks.length + 1)
    setCurrentBlock({
      id: blockIdRef.current++,
      // Если теперь двигаемся ВПРАВО - начинаем слева (-width), иначе справа (375)
      x: nextMovingRight ? -nextWidth : 375,
      width: nextWidth,
      color: nextColors.main,
      shadowColor: nextColors.shadow,
      perfect: false,
    })
  }, [gameStarted, gameOver, currentBlock, blocks, combo, movingRight, score, bestScore, hapticImpact, hapticSuccess, hapticError])

  // Анимация падающих частей
  useEffect(() => {
    if (fallingPieces.length === 0) return

    const animate = () => {
      setFallingPieces(prev =>
        prev
          .map(piece => ({
            ...piece,
            y: piece.y + 10,
            x: piece.x + (piece.side === 'left' ? -2 : 2),
          }))
          .filter(piece => piece.y < 600)
      )
    }

    const interval = setInterval(animate, 16)
    return () => clearInterval(interval)
  }, [fallingPieces.length])

  // Инициализация
  useEffect(() => {
    initGame()
  }, [initGame])

  // Отправка результата
  const submitScore = () => {
    sendData({
      game: 'stack-tower',
      score,
    })
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-end relative overflow-hidden select-none"
      style={{
        background: 'linear-gradient(180deg, #E8F4F8 0%, #FFF5F5 50%, #F5F0FF 100%)',
      }}
      onClick={placeBlock}
      onTouchStart={(e) => {
        e.preventDefault()
        placeBlock()
      }}
    >
      {/* Декоративные облака */}
      <div className="absolute top-20 left-10 w-32 h-16 bg-white/60 rounded-full blur-xl" />
      <div className="absolute top-40 right-20 w-24 h-12 bg-white/50 rounded-full blur-xl" />
      <div className="absolute top-60 left-1/3 w-20 h-10 bg-white/40 rounded-full blur-xl" />

      {/* Счёт */}
      <div className="absolute top-8 left-0 right-0 text-center pointer-events-none z-20">
        <div className="text-6xl font-light text-gray-700" style={{ fontFamily: 'system-ui' }}>
          {score}
        </div>
        {bestScore > 0 && (
          <div className="text-sm text-gray-400">
            Best: {bestScore}
          </div>
        )}
        {combo > 1 && (
          <div className="text-orange-500 font-medium animate-pulse">
            Combo x{combo}!
          </div>
        )}
      </div>

      {/* Perfect текст */}
      {showPerfect && (
        <div className="absolute top-1/3 left-0 right-0 text-center pointer-events-none z-30">
          <div
            className="text-4xl font-bold text-transparent bg-clip-text animate-perfect-glow"
            style={{
              backgroundImage: 'linear-gradient(90deg, #FFB5BA, #B5D4FF, #D4B5FF)',
              animation: 'pulse 0.5s ease-out',
            }}
          >
            PERFECT!
          </div>
        </div>
      )}

      {/* Игровое поле */}
      <div
        className="relative w-full max-w-sm overflow-hidden"
        style={{ height: '70vh' }}
      >
        {/* Башня */}
        <div
          className="absolute bottom-0 left-0 right-0 transition-transform duration-300"
          style={{
            transform: `translateY(${Math.max(0, cameraOffset - 200)}px)`,
          }}
        >
          {/* Основание */}
          <div
            className="absolute bottom-0 left-1/2 -translate-x-1/2"
            style={{
              width: 250,
              height: 20,
              background: 'linear-gradient(180deg, #E0E0E0, #BDBDBD)',
              borderRadius: '4px 4px 0 0',
            }}
          />

          {/* Блоки башни */}
          {blocks.map((block, index) => (
            <div
              key={block.id}
              className="absolute transition-all duration-150"
              style={{
                left: block.x,
                bottom: 20 + index * BLOCK_HEIGHT,
                width: block.width,
                height: BLOCK_HEIGHT,
              }}
            >
              {/* Тень блока */}
              <div
                className="absolute -bottom-2 left-1"
                style={{
                  width: block.width,
                  height: BLOCK_HEIGHT,
                  backgroundColor: block.shadowColor,
                  borderRadius: 4,
                  transform: 'skewX(-2deg)',
                }}
              />
              {/* Сам блок */}
              <div
                className={`absolute inset-0 rounded transition-all ${block.perfect ? 'animate-perfect-glow' : ''}`}
                style={{
                  backgroundColor: block.color,
                  boxShadow: block.perfect
                    ? `0 0 20px ${block.color}, inset 0 2px 4px rgba(255,255,255,0.5)`
                    : 'inset 0 2px 4px rgba(255,255,255,0.5)',
                }}
              />
            </div>
          ))}

          {/* Текущий движущийся блок */}
          {currentBlock && !gameOver && (
            <div
              className="absolute"
              style={{
                left: currentBlock.x,
                bottom: 20 + blocks.length * BLOCK_HEIGHT,
                width: currentBlock.width,
                height: BLOCK_HEIGHT,
              }}
            >
              {/* Тень */}
              <div
                className="absolute -bottom-2 left-1"
                style={{
                  width: currentBlock.width,
                  height: BLOCK_HEIGHT,
                  backgroundColor: currentBlock.shadowColor,
                  borderRadius: 4,
                  transform: 'skewX(-2deg)',
                }}
              />
              {/* Блок */}
              <div
                className="absolute inset-0 rounded"
                style={{
                  backgroundColor: currentBlock.color,
                  boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.5)',
                }}
              />
            </div>
          )}

          {/* Падающие куски */}
          {fallingPieces.map(piece => (
            <div
              key={piece.id}
              className="absolute"
              style={{
                left: piece.x,
                bottom: 20 + blocks.length * BLOCK_HEIGHT - piece.y,
                width: piece.width,
                height: BLOCK_HEIGHT,
                backgroundColor: piece.color,
                borderRadius: 4,
                opacity: Math.max(0, 1 - piece.y / 300),
                transform: `rotate(${piece.side === 'left' ? -piece.y / 10 : piece.y / 10}deg)`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Инструкция */}
      {!gameStarted && !gameOver && (
        <div className="absolute bottom-32 left-0 right-0 text-center pointer-events-none">
          <div className="text-gray-500 text-lg">Tap to place block</div>
        </div>
      )}

      {/* Game Over */}
      {gameOver && (
        <div className="absolute inset-0 z-20 bg-white/80 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center p-8">
            <h2 className="text-4xl font-light text-gray-700 mb-2">Game Over</h2>
            <div className="text-5xl font-light text-gray-800 mb-4">{score}</div>
            {score >= bestScore && score > 0 && (
              <div className="text-orange-500 mb-4">🏆 New Record!</div>
            )}
            <div className="flex gap-4 justify-center">
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  initGame()
                }}
                className="px-8 py-4 rounded-2xl text-white font-medium text-lg shadow-lg active:scale-95 transition-transform"
                style={{
                  background: 'linear-gradient(135deg, #FFB5BA, #B5D4FF)',
                }}
              >
                Play Again
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  submitScore()
                }}
                className="px-6 py-4 rounded-2xl text-gray-600 font-medium border-2 border-gray-200 active:scale-95 transition-transform"
              >
                Submit
              </button>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation()
                onBack()
              }}
              className="mt-4 text-gray-400 hover:text-gray-600 transition-colors"
            >
              ← Back to Menu
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
