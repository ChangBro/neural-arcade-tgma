# Neural Arcade

**Telegram Mini App** с коллекцией из 12 аркадных игр в киберпанк-стиле.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)
![Tailwind](https://img.shields.io/badge/Tailwind-4.0-06B6D4?logo=tailwindcss)
![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?logo=vite)

## Игры

| # | Игра | Описание |
|---|------|----------|
| 1 | **Combo Blast** | Match-puzzle — соединяй группы одинаковых блоков |
| 2 | **2048 Galaxy** | Космическая версия 2048 |
| 3 | **Schulte Matrix** | Хакерский тренажёр внимания |
| 4 | **Color Switch** | Проходи через свой цвет |
| 5 | **Stack Tower** | Строй башню, попадай точно |
| 6 | **Neon Drop** | Лови падающие блоки в зоне |
| 7 | **Chrono Stasis** | Останови таймер ровно на 1.000с |
| 8 | **Neon Pacman** | Собирай data-точки, избегай врагов |
| 9 | **Flow Connect** | Соедини точки одного цвета |
| 10 | **Sliding Puzzle** | Классические пятнашки |
| 11 | **Tic Tac Toe** | Крестики-нолики против AI |
| 12 | **Simon Says** | Запомни и повтори последовательность |

## Стек

- **React 19** — UI
- **TypeScript 5.7** — типизация
- **Tailwind CSS 4** — стили
- **Vite 6** — сборка
- **Telegram WebApp SDK** — интеграция с Telegram

## Быстрый старт

```bash
# Клонировать
git clone https://github.com/ChangBro/neural-arcade-tgma.git
cd neural-arcade-tgma

# Установить зависимости
npm install

# Запустить dev-сервер
npm run dev
```

Открой http://localhost:5173

## Сборка

```bash
npm run build
```

Билд появится в папке `dist/`.

## Telegram интеграция

Приложение использует [Telegram WebApp API](https://core.telegram.org/bots/webapps):

- Haptic feedback (вибрация)
- Кнопка "Назад"
- Данные пользователя
- Отправка результатов в бот

### Хук useTelegram

```typescript
import { useTelegram } from '@/hooks/useTelegram'

const {
  isReady,        // SDK загружен
  user,           // Telegram user
  hapticImpact,   // Вибрация
  sendData,       // Отправить данные в бот
  showBackButton, // Показать кнопку назад
} = useTelegram()
```

## Структура проекта

```
src/
├── App.tsx              # Главное меню
├── main.tsx             # Entry point
├── index.css            # Tailwind + анимации
├── components/
│   └── ui/
│       └── Button.tsx   # UI компоненты
├── games/
│   ├── ComboBlastGame.tsx
│   ├── SpaceGalaxyGame.tsx
│   ├── SchulteMatrixGame.tsx
│   ├── ColorSwitchGame.tsx
│   ├── StackTowerGame.tsx
│   ├── NeonDropGame.tsx
│   ├── ChronoStasisGame.tsx
│   ├── NeonPacmanGame.tsx
│   ├── FlowConnectGame.tsx
│   ├── SlidingPuzzleGame.tsx
│   ├── TicTacToeGame.tsx
│   └── SimonSaysGame.tsx
├── hooks/
│   └── useTelegram.ts   # Telegram SDK хук
└── lib/
    └── utils.ts         # Утилиты (cn)
```

## Деплой

### Vercel / Netlify

1. Подключи репозиторий
2. Build command: `npm run build`
3. Output directory: `dist`

### Свой сервер

```bash
npm run build
# Скопируй содержимое dist/ на сервер
```

### Настройка в BotFather

1. Открой [@BotFather](https://t.me/BotFather)
2. `/mybots` → Выбери бота → `Bot Settings` → `Menu Button`
3. Укажи URL где задеплоено приложение

## Лицензия

MIT

---

Made with ⚡ by [Limira WebWave Studio](https://github.com/ChangBro)
