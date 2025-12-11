import { type FC, useState, useCallback, useEffect, useRef } from 'react'
import { useTelegram } from '@/hooks/useTelegram'

interface TicTacToeGameProps {
  onBack: () => void
}

type Player = 'X' | 'O' | null
type GameState = 'menu' | 'playing' | 'gameover'
type BoardSize = 3 | 4 | 5
type GameMode = '2players' | 'vsBot'
type BotDifficulty = 'easy' | 'medium' | 'hard'
type FirstMove = 'player' | 'bot' | 'random'

interface GameResult {
  winner: Player
  line: number[] | null
}

// Цвета игроков
const PLAYER_COLORS = {
  X: { primary: 'cyan', gradient: 'from-cyan-400 to-cyan-600', text: 'text-cyan-400' },
  O: { primary: 'pink', gradient: 'from-pink-400 to-pink-600', text: 'text-pink-400' },
}

/**
 * Tic Tac Toe — Крестики-нолики
 * Два игрока или против бота
 */
export const TicTacToeGame: FC<TicTacToeGameProps> = ({ onBack }) => {
  const [gameState, setGameState] = useState<GameState>('menu')
  const [gameMode, setGameMode] = useState<GameMode>('2players')
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('medium')
  const [firstMove, setFirstMove] = useState<FirstMove>('random')
  const [playerSymbol, setPlayerSymbol] = useState<'X' | 'O'>('X')
  const [boardSize, setBoardSize] = useState<BoardSize>(3)
  const [board, setBoard] = useState<Player[]>([])
  const [currentPlayer, setCurrentPlayer] = useState<'X' | 'O'>('X')
  const [result, setResult] = useState<GameResult | null>(null)
  const [scores, setScores] = useState({ X: 0, O: 0, draws: 0 })
  const [isThinking, setIsThinking] = useState(false)

  const botTimeoutRef = useRef<number | null>(null)
  const { hapticImpact, hapticSuccess, hapticError } = useTelegram()

  // Очистка таймаутов
  useEffect(() => {
    return () => {
      if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current)
    }
  }, [])

  // Количество в ряд для победы
  const getWinLength = (size: BoardSize) => size === 3 ? 3 : 4

  // Генерация всех возможных линий
  const getLines = useCallback((size: BoardSize): number[][] => {
    const winLength = getWinLength(size)
    const lines: number[][] = []

    // Горизонтали
    for (let row = 0; row < size; row++) {
      for (let col = 0; col <= size - winLength; col++) {
        const line: number[] = []
        for (let i = 0; i < winLength; i++) {
          line.push(row * size + col + i)
        }
        lines.push(line)
      }
    }

    // Вертикали
    for (let col = 0; col < size; col++) {
      for (let row = 0; row <= size - winLength; row++) {
        const line: number[] = []
        for (let i = 0; i < winLength; i++) {
          line.push((row + i) * size + col)
        }
        lines.push(line)
      }
    }

    // Диагонали (главные)
    for (let row = 0; row <= size - winLength; row++) {
      for (let col = 0; col <= size - winLength; col++) {
        const line: number[] = []
        for (let i = 0; i < winLength; i++) {
          line.push((row + i) * size + col + i)
        }
        lines.push(line)
      }
    }

    // Диагонали (побочные)
    for (let row = 0; row <= size - winLength; row++) {
      for (let col = winLength - 1; col < size; col++) {
        const line: number[] = []
        for (let i = 0; i < winLength; i++) {
          line.push((row + i) * size + col - i)
        }
        lines.push(line)
      }
    }

    return lines
  }, [])

  // Проверка победителя
  const checkWinner = useCallback((board: Player[], size: BoardSize): GameResult => {
    const lines = getLines(size)

    for (const line of lines) {
      const first = board[line[0]]
      if (first && line.every(i => board[i] === first)) {
        return { winner: first, line }
      }
    }

    if (board.every(cell => cell !== null)) {
      return { winner: null, line: null }
    }

    return { winner: null, line: null }
  }, [getLines])

  // ==================== БОТ ====================

  // Получить пустые клетки
  const getEmptyCells = (board: Player[]): number[] => {
    return board.map((cell, i) => cell === null ? i : -1).filter(i => i !== -1)
  }

  // Оценка линии для бота
  const evaluateLine = (board: Player[], line: number[], player: Player): number => {
    let playerCount = 0
    let opponentCount = 0
    let emptyCount = 0
    const opponent = player === 'X' ? 'O' : 'X'

    for (const i of line) {
      if (board[i] === player) playerCount++
      else if (board[i] === opponent) opponentCount++
      else emptyCount++
    }

    // Линия заблокирована — бесполезна
    if (playerCount > 0 && opponentCount > 0) return 0

    // Чем больше своих в линии, тем лучше
    if (playerCount > 0) {
      return Math.pow(10, playerCount)
    }

    // Чем больше чужих, тем опаснее (надо блокировать)
    if (opponentCount > 0) {
      return -Math.pow(10, opponentCount) * 0.9
    }

    return 1 // Пустая линия — небольшой бонус
  }

  // Найти выигрышный/блокирующий ход
  const findWinningMove = (board: Player[], player: Player, size: BoardSize): number | null => {
    const lines = getLines(size)
    const winLength = getWinLength(size)

    for (const line of lines) {
      let playerCount = 0
      let emptyIndex = -1

      for (const i of line) {
        if (board[i] === player) playerCount++
        else if (board[i] === null) emptyIndex = i
      }

      // Если winLength-1 своих и 1 пустая — победный ход
      if (playerCount === winLength - 1 && emptyIndex !== -1) {
        return emptyIndex
      }
    }

    return null
  }

  // Оценка позиции клетки
  const evaluatePosition = (board: Player[], index: number, player: Player, size: BoardSize): number => {
    const lines = getLines(size)
    let score = 0

    // Центр — стратегически важен
    const center = Math.floor(size / 2)
    const row = Math.floor(index / size)
    const col = index % size
    if (row === center && col === center) score += 3

    // Углы тоже хороши
    if ((row === 0 || row === size - 1) && (col === 0 || col === size - 1)) score += 2

    // Оцениваем все линии, проходящие через эту клетку
    for (const line of lines) {
      if (line.includes(index)) {
        score += evaluateLine(board, line, player)
      }
    }

    return score
  }

  // Минимакс (упрощённый, для сложного режима)
  const minimax = (
    board: Player[],
    depth: number,
    isMaximizing: boolean,
    size: BoardSize,
    alpha: number,
    beta: number,
    botSym: 'X' | 'O'
  ): number => {
    const result = checkWinner(board, size)
    const playerSym: 'X' | 'O' = botSym === 'X' ? 'O' : 'X'

    if (result.winner === botSym) return 100 - depth // Бот выиграл
    if (result.winner === playerSym) return depth - 100 // Игрок выиграл
    if (board.every(cell => cell !== null)) return 0 // Ничья

    // Ограничение глубины для производительности
    if (depth >= 6) {
      // Эвристическая оценка
      let score = 0
      const lines = getLines(size)
      for (const line of lines) {
        score += evaluateLine(board, line, botSym)
      }
      return score / 100
    }

    const emptyCells = getEmptyCells(board)

    if (isMaximizing) {
      let maxEval = -Infinity
      for (const i of emptyCells) {
        board[i] = botSym
        const evalScore = minimax(board, depth + 1, false, size, alpha, beta, botSym)
        board[i] = null
        maxEval = Math.max(maxEval, evalScore)
        alpha = Math.max(alpha, evalScore)
        if (beta <= alpha) break
      }
      return maxEval
    } else {
      let minEval = Infinity
      for (const i of emptyCells) {
        board[i] = playerSym
        const evalScore = minimax(board, depth + 1, true, size, alpha, beta, botSym)
        board[i] = null
        minEval = Math.min(minEval, evalScore)
        beta = Math.min(beta, evalScore)
        if (beta <= alpha) break
      }
      return minEval
    }
  }

  // Ход бота
  const getBotMove = useCallback((board: Player[], size: BoardSize, difficulty: BotDifficulty, botSym: 'X' | 'O'): number => {
    const emptyCells = getEmptyCells(board)
    if (emptyCells.length === 0) return -1

    const playerSym: 'X' | 'O' = botSym === 'X' ? 'O' : 'X'

    // ====== ЛЁГКИЙ ======
    if (difficulty === 'easy') {
      // 70% случайный ход, 30% пытается выиграть/блокировать
      if (Math.random() < 0.7) {
        return emptyCells[Math.floor(Math.random() * emptyCells.length)]
      }

      // Попробовать выиграть
      const winMove = findWinningMove(board, botSym, size)
      if (winMove !== null) return winMove

      // Случайный
      return emptyCells[Math.floor(Math.random() * emptyCells.length)]
    }

    // ====== СРЕДНИЙ ======
    if (difficulty === 'medium') {
      // 1. Попробовать выиграть
      const winMove = findWinningMove(board, botSym, size)
      if (winMove !== null) return winMove

      // 2. Блокировать игрока
      const blockMove = findWinningMove(board, playerSym, size)
      if (blockMove !== null) return blockMove

      // 3. Оценить позиции и выбрать лучшую (с 20% шансом ошибки)
      if (Math.random() < 0.2) {
        return emptyCells[Math.floor(Math.random() * emptyCells.length)]
      }

      let bestMove = emptyCells[0]
      let bestScore = -Infinity

      for (const i of emptyCells) {
        const score = evaluatePosition(board, i, botSym, size)
        if (score > bestScore) {
          bestScore = score
          bestMove = i
        }
      }

      return bestMove
    }

    // ====== СЛОЖНЫЙ ======
    // 1. Попробовать выиграть
    const winMove = findWinningMove(board, botSym, size)
    if (winMove !== null) return winMove

    // 2. Блокировать игрока
    const blockMove = findWinningMove(board, playerSym, size)
    if (blockMove !== null) return blockMove

    // 3. Для 3x3 — полный минимакс
    if (size === 3) {
      let bestMove = emptyCells[0]
      let bestScore = -Infinity
      const boardCopy = [...board]

      for (const i of emptyCells) {
        boardCopy[i] = botSym
        const score = minimax(boardCopy, 0, false, size, -Infinity, Infinity, botSym)
        boardCopy[i] = null

        if (score > bestScore) {
          bestScore = score
          bestMove = i
        }
      }

      return bestMove
    }

    // 4. Для больших полей — эвристика
    let bestMove = emptyCells[0]
    let bestScore = -Infinity

    for (const i of emptyCells) {
      const score = evaluatePosition(board, i, botSym, size)
      if (score > bestScore) {
        bestScore = score
        bestMove = i
      }
    }

    return bestMove
  }, [getLines, checkWinner])

  // ==================== ИГРА ====================

  // Старт игры
  const startGame = (size: BoardSize, mode: GameMode) => {
    hapticImpact('medium')
    setBoardSize(size)
    setGameMode(mode)
    setBoard(Array(size * size).fill(null))
    setResult(null)
    setIsThinking(false)

    // Определяем кто ходит первым в режиме vs Бот
    if (mode === 'vsBot') {
      let botGoesFirst = false

      if (firstMove === 'bot') {
        botGoesFirst = true
      } else if (firstMove === 'random') {
        botGoesFirst = Math.random() < 0.5
      }
      // firstMove === 'player' — игрок первый (botGoesFirst = false)

      // Бот всегда O, игрок всегда X
      // Но кто ходит первым — определяется выше
      setPlayerSymbol('X')
      setCurrentPlayer(botGoesFirst ? 'O' : 'X')
    } else {
      // 2 игрока — всегда X первый
      setCurrentPlayer('X')
    }

    setGameState('playing')
  }

  // Проверка после хода
  const checkGameEnd = useCallback((newBoard: Player[]) => {
    const gameResult = checkWinner(newBoard, boardSize)

    if (gameResult.winner || newBoard.every(cell => cell !== null)) {
      if (gameResult.winner) {
        hapticSuccess()
        setScores(s => ({ ...s, [gameResult.winner!]: s[gameResult.winner!] + 1 }))
      } else {
        hapticError()
        setScores(s => ({ ...s, draws: s.draws + 1 }))
      }
      setResult(gameResult)
      setGameState('gameover')
      return true
    }
    return false
  }, [boardSize, checkWinner, hapticSuccess, hapticError])

  // Символ бота (противоположный игроку)
  const botSymbol: 'X' | 'O' = playerSymbol === 'X' ? 'O' : 'X'

  // Ход бота
  useEffect(() => {
    if (
      gameState !== 'playing' ||
      gameMode !== 'vsBot' ||
      currentPlayer !== botSymbol ||
      result
    ) return

    setIsThinking(true)

    // Задержка для "размышления"
    const delay = botDifficulty === 'easy' ? 400 : botDifficulty === 'medium' ? 600 : 800

    botTimeoutRef.current = window.setTimeout(() => {
      const move = getBotMove(board, boardSize, botDifficulty, botSymbol)

      if (move !== -1) {
        hapticImpact('light')
        const newBoard = [...board]
        newBoard[move] = botSymbol
        setBoard(newBoard)

        if (!checkGameEnd(newBoard)) {
          setCurrentPlayer(playerSymbol)
        }
      }

      setIsThinking(false)
    }, delay)

    return () => {
      if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current)
    }
  }, [gameState, gameMode, currentPlayer, board, boardSize, botDifficulty, result, getBotMove, checkGameEnd, hapticImpact, botSymbol, playerSymbol])

  // Клик по клетке
  const handleCellClick = (index: number) => {
    if (gameState !== 'playing' || board[index] || result?.winner) return
    if (gameMode === 'vsBot' && currentPlayer === botSymbol) return // Ход бота
    if (isThinking) return

    hapticImpact('light')

    const newBoard = [...board]
    newBoard[index] = currentPlayer
    setBoard(newBoard)

    if (!checkGameEnd(newBoard)) {
      setCurrentPlayer(currentPlayer === 'X' ? 'O' : 'X')
    }
  }

  // Размер клетки
  const getCellSize = () => {
    switch (boardSize) {
      case 3: return 'w-20 h-20 text-4xl'
      case 4: return 'w-16 h-16 text-3xl'
      case 5: return 'w-12 h-12 text-2xl'
      default: return 'w-16 h-16 text-3xl'
    }
  }

  // Рендер символа
  const renderSymbol = (player: Player) => {
    if (player === 'X') return <span className="text-cyan-400 font-bold">✕</span>
    if (player === 'O') return <span className="text-pink-400 font-bold">○</span>
    return null
  }

  // Название сложности
  const getDifficultyName = (diff: BotDifficulty) => {
    switch (diff) {
      case 'easy': return 'ЛЁГКИЙ'
      case 'medium': return 'СРЕДНИЙ'
      case 'hard': return 'СЛОЖНЫЙ'
    }
  }

  return (
    <div className="min-h-screen bg-black p-4 flex flex-col">
      {/* Шапка */}
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => {
            hapticImpact('light')
            if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current)
            if (gameState === 'menu') {
              onBack()
            } else {
              setGameState('menu')
            }
          }}
          className="w-10 h-10 rounded-lg bg-purple-500/20 border border-purple-500/50
                     flex items-center justify-center text-purple-400"
        >
          ←
        </button>
        <h1 className="text-xl font-cyber font-bold text-purple-400 tracking-wider">
          TIC TAC TOE
        </h1>
        <div className="w-10" />
      </div>

      {/* Меню */}
      {gameState === 'menu' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <div className="text-5xl mb-2">
            <span className="text-cyan-400">✕</span>
            <span className="text-purple-400 mx-2">vs</span>
            <span className="text-pink-400">○</span>
          </div>

          {/* Счёт */}
          {(scores.X > 0 || scores.O > 0 || scores.draws > 0) && (
            <div className="flex gap-6 mb-2 text-sm font-mono">
              <div className="text-cyan-400">✕ {scores.X}</div>
              <div className="text-gray-400">🤝 {scores.draws}</div>
              <div className="text-pink-400">○ {scores.O}</div>
            </div>
          )}

          {/* Выбор режима */}
          <div className="text-center mb-2">
            <p className="text-purple-400/80 text-sm font-mono mb-2">РЕЖИМ:</p>
            <div className="flex gap-3">
              <button
                onClick={() => setGameMode('2players')}
                className={`px-4 py-2 rounded-lg font-mono text-sm transition-all
                  ${gameMode === '2players'
                    ? 'bg-purple-500 text-white'
                    : 'bg-purple-500/20 border border-purple-500/50 text-purple-400'
                  }`}
              >
                👥 2 ИГРОКА
              </button>
              <button
                onClick={() => setGameMode('vsBot')}
                className={`px-4 py-2 rounded-lg font-mono text-sm transition-all
                  ${gameMode === 'vsBot'
                    ? 'bg-purple-500 text-white'
                    : 'bg-purple-500/20 border border-purple-500/50 text-purple-400'
                  }`}
              >
                🤖 vs БОТ
              </button>
            </div>
          </div>

          {/* Настройки бота */}
          {gameMode === 'vsBot' && (
            <>
              {/* Выбор сложности */}
              <div className="text-center mb-2">
                <p className="text-purple-400/60 text-xs font-mono mb-2">СЛОЖНОСТЬ:</p>
                <div className="flex gap-2 justify-center">
                  {(['easy', 'medium', 'hard'] as BotDifficulty[]).map(diff => (
                    <button
                      key={diff}
                      onClick={() => setBotDifficulty(diff)}
                      className={`px-3 py-1 rounded text-xs font-mono transition-all
                        ${botDifficulty === diff
                          ? diff === 'easy' ? 'bg-green-500 text-white'
                            : diff === 'medium' ? 'bg-yellow-500 text-black'
                            : 'bg-red-500 text-white'
                          : 'bg-gray-700 text-gray-400'
                        }`}
                    >
                      {getDifficultyName(diff)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Выбор первого хода */}
              <div className="text-center mb-2">
                <p className="text-purple-400/60 text-xs font-mono mb-2">ПЕРВЫЙ ХОД:</p>
                <div className="flex gap-2 justify-center">
                  <button
                    onClick={() => setFirstMove('player')}
                    className={`px-3 py-1 rounded text-xs font-mono transition-all
                      ${firstMove === 'player'
                        ? 'bg-cyan-500 text-white'
                        : 'bg-gray-700 text-gray-400'
                      }`}
                  >
                    👤 ТЫ
                  </button>
                  <button
                    onClick={() => setFirstMove('random')}
                    className={`px-3 py-1 rounded text-xs font-mono transition-all
                      ${firstMove === 'random'
                        ? 'bg-purple-500 text-white'
                        : 'bg-gray-700 text-gray-400'
                      }`}
                  >
                    🎲 РАНДОМ
                  </button>
                  <button
                    onClick={() => setFirstMove('bot')}
                    className={`px-3 py-1 rounded text-xs font-mono transition-all
                      ${firstMove === 'bot'
                        ? 'bg-pink-500 text-white'
                        : 'bg-gray-700 text-gray-400'
                      }`}
                  >
                    🤖 БОТ
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Выбор размера */}
          <div className="text-center">
            <p className="text-purple-400/80 text-sm font-mono mb-2">РАЗМЕР ПОЛЯ:</p>
            <div className="flex gap-3">
              {([3, 4, 5] as BoardSize[]).map(size => (
                <button
                  key={size}
                  onClick={() => startGame(size, gameMode)}
                  className="px-5 py-2 bg-purple-500/20 border border-purple-500 rounded-lg
                             text-purple-400 font-cyber font-bold tracking-wider
                             hover:bg-purple-500/30 active:scale-95 transition-all"
                >
                  {size}×{size}
                </button>
              ))}
            </div>
            <p className="text-purple-400/40 text-xs font-mono mt-2">
              3×3: 3 в ряд • 4×4 и 5×5: 4 в ряд
            </p>
          </div>

          {/* Сброс счёта */}
          {(scores.X > 0 || scores.O > 0 || scores.draws > 0) && (
            <button
              onClick={() => {
                hapticImpact('light')
                setScores({ X: 0, O: 0, draws: 0 })
              }}
              className="text-gray-500 text-xs font-mono hover:text-gray-400 mt-2"
            >
              Сбросить счёт
            </button>
          )}
        </div>
      )}

      {/* Игра */}
      {(gameState === 'playing' || gameState === 'gameover') && (
        <div className="flex-1 flex flex-col items-center gap-3">
          {/* Индикатор хода / Результат */}
          <div className="text-center">
            {gameState === 'playing' ? (
              <div className={`text-lg font-cyber font-bold ${PLAYER_COLORS[currentPlayer].text}`}>
                {isThinking ? (
                  <span className="animate-pulse">🤖 БОТ ДУМАЕТ...</span>
                ) : (
                  <>
                    ХОД: {currentPlayer === 'X' ? '✕ ВЫ' : gameMode === 'vsBot' ? '○ БОТ' : '○ ИГРОК 2'}
                  </>
                )}
              </div>
            ) : (
              <div className="text-lg font-cyber font-bold">
                {result?.winner ? (
                  <span className={PLAYER_COLORS[result.winner].text}>
                    {result.winner === 'X'
                      ? '✕ ВЫ ПОБЕДИЛИ!'
                      : gameMode === 'vsBot'
                        ? '○ БОТ ПОБЕДИЛ!'
                        : '○ ИГРОК 2 ПОБЕДИЛ!'
                    }
                  </span>
                ) : (
                  <span className="text-gray-400">НИЧЬЯ! 🤝</span>
                )}
              </div>
            )}
          </div>

          {/* Режим и сложность */}
          <div className="text-xs font-mono text-gray-500">
            {gameMode === 'vsBot' ? `🤖 ${getDifficultyName(botDifficulty)}` : '👥 2 ИГРОКА'}
          </div>

          {/* Счёт */}
          <div className="flex gap-6 text-sm font-mono">
            <div className="text-cyan-400">✕ {scores.X}</div>
            <div className="text-gray-400">🤝 {scores.draws}</div>
            <div className="text-pink-400">○ {scores.O}</div>
          </div>

          {/* Игровое поле */}
          <div
            className="grid gap-1 p-2 rounded-lg border-2 border-purple-500/30 bg-black/50"
            style={{ gridTemplateColumns: `repeat(${boardSize}, 1fr)` }}
          >
            {board.map((cell, index) => {
              const isWinningCell = result?.line?.includes(index)

              return (
                <button
                  key={index}
                  onClick={() => handleCellClick(index)}
                  disabled={gameState === 'gameover' || !!cell || isThinking}
                  className={`
                    ${getCellSize()} rounded-lg font-cyber
                    transition-all duration-150
                    flex items-center justify-center
                    ${cell
                      ? 'bg-gray-900/50 border border-gray-700'
                      : 'bg-gray-800/50 border border-gray-700 hover:bg-gray-700/50 hover:border-purple-500/50'
                    }
                    ${isWinningCell ? 'ring-2 ring-yellow-400 animate-pulse' : ''}
                    ${isThinking ? 'cursor-not-allowed' : ''}
                    active:scale-95
                  `}
                >
                  {renderSymbol(cell)}
                </button>
              )
            })}
          </div>

          {/* Кнопки */}
          <div className="flex gap-4 mt-2">
            <button
              onClick={() => startGame(boardSize, gameMode)}
              className="px-6 py-2 bg-purple-500/20 border border-purple-500 rounded-lg
                         text-purple-400 font-mono hover:bg-purple-500/30 active:scale-95"
            >
              {gameState === 'gameover' ? 'ЕЩЁ РАЗ' : '🔄 ЗАНОВО'}
            </button>
            <button
              onClick={() => {
                if (botTimeoutRef.current) clearTimeout(botTimeoutRef.current)
                setGameState('menu')
              }}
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

export default TicTacToeGame
