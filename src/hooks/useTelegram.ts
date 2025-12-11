import { useEffect, useState, useCallback } from 'react'

/**
 * Типы для Telegram WebApp SDK
 */
interface TelegramUser {
  id: number
  first_name: string
  last_name?: string
  username?: string
  language_code?: string
  is_premium?: boolean
}

interface TelegramWebApp {
  initData: string
  initDataUnsafe: {
    user?: TelegramUser
    query_id?: string
    start_param?: string
  }
  version: string
  platform: string
  colorScheme: 'light' | 'dark'
  themeParams: {
    bg_color?: string
    text_color?: string
    hint_color?: string
    link_color?: string
    button_color?: string
    button_text_color?: string
    secondary_bg_color?: string
  }
  isExpanded: boolean
  viewportHeight: number
  viewportStableHeight: number
  headerColor: string
  backgroundColor: string
  isClosingConfirmationEnabled: boolean
  BackButton: {
    isVisible: boolean
    show: () => void
    hide: () => void
    onClick: (callback: () => void) => void
    offClick: (callback: () => void) => void
  }
  MainButton: {
    text: string
    color: string
    textColor: string
    isVisible: boolean
    isActive: boolean
    isProgressVisible: boolean
    setText: (text: string) => void
    onClick: (callback: () => void) => void
    offClick: (callback: () => void) => void
    show: () => void
    hide: () => void
    enable: () => void
    disable: () => void
    showProgress: (leaveActive?: boolean) => void
    hideProgress: () => void
  }
  HapticFeedback: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void
    selectionChanged: () => void
  }
  ready: () => void
  expand: () => void
  close: () => void
  sendData: (data: string) => void
  setHeaderColor: (color: string) => void
  setBackgroundColor: (color: string) => void
  enableClosingConfirmation: () => void
  disableClosingConfirmation: () => void
  showPopup: (params: {
    title?: string
    message: string
    buttons?: Array<{
      id?: string
      type?: 'default' | 'ok' | 'close' | 'cancel' | 'destructive'
      text?: string
    }>
  }, callback?: (button_id: string) => void) => void
  showAlert: (message: string, callback?: () => void) => void
  showConfirm: (message: string, callback?: (confirmed: boolean) => void) => void
}

declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebApp
    }
  }
}

/**
 * Хук для работы с Telegram WebApp SDK
 */
export function useTelegram() {
  const [isReady, setIsReady] = useState(false)
  const [user, setUser] = useState<TelegramUser | null>(null)
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>('dark')

  const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null

  useEffect(() => {
    if (tg) {
      // Инициализация WebApp
      tg.ready()
      tg.expand()

      // Устанавливаем тёмную тему для игр
      tg.setHeaderColor('#000000')
      tg.setBackgroundColor('#000000')

      // Получаем данные пользователя
      if (tg.initDataUnsafe?.user) {
        setUser(tg.initDataUnsafe.user)
      }

      // Цветовая схема
      setColorScheme(tg.colorScheme)

      setIsReady(true)
    } else {
      // Для разработки без Telegram
      setIsReady(true)
      setUser({
        id: 123456789,
        first_name: 'Test',
        username: 'testuser',
        language_code: 'ru'
      })
    }
  }, [tg])

  /**
   * Вибрация при успешном действии
   */
  const hapticSuccess = useCallback(() => {
    tg?.HapticFeedback.notificationOccurred('success')
  }, [tg])

  /**
   * Вибрация при ошибке
   */
  const hapticError = useCallback(() => {
    tg?.HapticFeedback.notificationOccurred('error')
  }, [tg])

  /**
   * Вибрация при нажатии
   */
  const hapticImpact = useCallback((style: 'light' | 'medium' | 'heavy' = 'medium') => {
    tg?.HapticFeedback.impactOccurred(style)
  }, [tg])

  /**
   * Вибрация при выборе
   */
  const hapticSelection = useCallback(() => {
    tg?.HapticFeedback.selectionChanged()
  }, [tg])

  /**
   * Отправить данные в бот (закрывает WebApp)
   */
  const sendData = useCallback((data: object) => {
    if (tg) {
      tg.sendData(JSON.stringify(data))
    } else {
      console.log('[Dev] sendData:', data)
    }
  }, [tg])

  /**
   * Закрыть WebApp
   */
  const close = useCallback(() => {
    tg?.close()
  }, [tg])

  /**
   * Показать кнопку "Назад"
   */
  const showBackButton = useCallback((callback: () => void) => {
    if (tg) {
      tg.BackButton.onClick(callback)
      tg.BackButton.show()
    }
  }, [tg])

  /**
   * Скрыть кнопку "Назад"
   */
  const hideBackButton = useCallback(() => {
    tg?.BackButton.hide()
  }, [tg])

  /**
   * Показать главную кнопку
   */
  const showMainButton = useCallback((text: string, callback: () => void) => {
    if (tg) {
      tg.MainButton.setText(text)
      tg.MainButton.onClick(callback)
      tg.MainButton.show()
    }
  }, [tg])

  /**
   * Скрыть главную кнопку
   */
  const hideMainButton = useCallback(() => {
    tg?.MainButton.hide()
  }, [tg])

  /**
   * Показать всплывающее сообщение
   */
  const showAlert = useCallback((message: string) => {
    if (tg) {
      tg.showAlert(message)
    } else {
      alert(message)
    }
  }, [tg])

  /**
   * Показать диалог подтверждения
   */
  const showConfirm = useCallback((message: string, callback: (confirmed: boolean) => void) => {
    if (tg) {
      tg.showConfirm(message, callback)
    } else {
      const result = window.confirm(message)
      callback(result)
    }
  }, [tg])

  return {
    tg,
    isReady,
    user,
    colorScheme,
    hapticSuccess,
    hapticError,
    hapticImpact,
    hapticSelection,
    sendData,
    close,
    showBackButton,
    hideBackButton,
    showMainButton,
    hideMainButton,
    showAlert,
    showConfirm,
  }
}

/**
 * Тип для результата игры (отправляется в бот)
 */
export interface GameResult {
  game: 'combo-blast' | 'neon-drop' | 'chrono-stasis' | 'space-galaxy-2048' | 'schulte-matrix' | 'color-switch' | 'stack-tower'
  score: number
  level?: number
  time?: number
  attempts?: number
  gridSize?: number
  won?: boolean
}
