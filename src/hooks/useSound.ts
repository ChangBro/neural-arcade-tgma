import { useCallback, useRef, useEffect, useState } from 'react'

// Типы звуков для игр
export type SoundType =
  // Общие звуки
  | 'click'
  | 'success'
  | 'error'
  | 'gameOver'
  | 'levelUp'
  | 'countdown'
  // Combo Blast
  | 'pop'
  | 'combo'
  | 'bigCombo'
  | 'shuffle'
  // Neon Drop
  | 'catch'
  | 'miss'
  | 'bonus'
  | 'drop'
  // Chrono Stasis
  | 'tick'
  | 'stop'
  | 'perfect'
  | 'close'

// Конфигурация звуков - частоты для Web Audio API
const SOUND_CONFIG: Record<SoundType, { freq: number; duration: number; type: OscillatorType; volume: number }> = {
  // Общие
  click: { freq: 800, duration: 50, type: 'sine', volume: 0.3 },
  success: { freq: 880, duration: 200, type: 'sine', volume: 0.4 },
  error: { freq: 200, duration: 300, type: 'sawtooth', volume: 0.3 },
  gameOver: { freq: 150, duration: 500, type: 'sawtooth', volume: 0.4 },
  levelUp: { freq: 660, duration: 300, type: 'sine', volume: 0.5 },
  countdown: { freq: 440, duration: 100, type: 'sine', volume: 0.3 },

  // Combo Blast
  pop: { freq: 600, duration: 80, type: 'sine', volume: 0.25 },
  combo: { freq: 700, duration: 150, type: 'triangle', volume: 0.35 },
  bigCombo: { freq: 900, duration: 250, type: 'triangle', volume: 0.45 },
  shuffle: { freq: 300, duration: 200, type: 'sawtooth', volume: 0.2 },

  // Neon Drop
  catch: { freq: 523, duration: 100, type: 'sine', volume: 0.35 },
  miss: { freq: 180, duration: 200, type: 'sawtooth', volume: 0.25 },
  bonus: { freq: 1047, duration: 150, type: 'sine', volume: 0.4 },
  drop: { freq: 220, duration: 50, type: 'triangle', volume: 0.2 },

  // Chrono Stasis
  tick: { freq: 1000, duration: 30, type: 'sine', volume: 0.15 },
  stop: { freq: 500, duration: 100, type: 'sine', volume: 0.3 },
  perfect: { freq: 880, duration: 400, type: 'sine', volume: 0.5 },
  close: { freq: 660, duration: 200, type: 'triangle', volume: 0.35 },
}

/**
 * Хук для воспроизведения звуковых эффектов через Web Audio API.
 * Киберпанк стиль - синтезированные электронные звуки.
 */
export function useSound() {
  const audioContextRef = useRef<AudioContext | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [volume, setVolume] = useState(0.5)

  // Инициализация AudioContext при первом взаимодействии
  const initAudio = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
    }
    // Резумаем если приостановлен (требование браузеров)
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume()
    }
    return audioContextRef.current
  }, [])

  // Воспроизведение звука
  const playSound = useCallback((type: SoundType) => {
    if (!soundEnabled) return

    const ctx = initAudio()
    if (!ctx) return

    const config = SOUND_CONFIG[type]
    if (!config) return

    try {
      // Осциллятор - источник звука
      const oscillator = ctx.createOscillator()
      oscillator.type = config.type
      oscillator.frequency.setValueAtTime(config.freq, ctx.currentTime)

      // Gain node для управления громкостью
      const gainNode = ctx.createGain()
      const finalVolume = config.volume * volume
      gainNode.gain.setValueAtTime(finalVolume, ctx.currentTime)

      // Плавное затухание для приятного звука
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + config.duration / 1000)

      // Соединяем узлы
      oscillator.connect(gainNode)
      gainNode.connect(ctx.destination)

      // Запуск и остановка
      oscillator.start(ctx.currentTime)
      oscillator.stop(ctx.currentTime + config.duration / 1000)
    } catch (e) {
      console.warn('Ошибка воспроизведения звука:', e)
    }
  }, [soundEnabled, volume, initAudio])

  // Воспроизведение мелодии (несколько нот подряд)
  const playMelody = useCallback((notes: { type: SoundType; delay: number }[]) => {
    if (!soundEnabled) return

    notes.forEach(({ type, delay }) => {
      setTimeout(() => playSound(type), delay)
    })
  }, [soundEnabled, playSound])

  // Мелодия победы
  const playWinMelody = useCallback(() => {
    playMelody([
      { type: 'success', delay: 0 },
      { type: 'levelUp', delay: 150 },
      { type: 'perfect', delay: 300 },
    ])
  }, [playMelody])

  // Мелодия проигрыша
  const playLoseMelody = useCallback(() => {
    playMelody([
      { type: 'error', delay: 0 },
      { type: 'gameOver', delay: 200 },
    ])
  }, [playMelody])

  // Очистка при размонтировании
  useEffect(() => {
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close()
      }
    }
  }, [])

  return {
    playSound,
    playMelody,
    playWinMelody,
    playLoseMelody,
    soundEnabled,
    setSoundEnabled,
    volume,
    setVolume,
    initAudio, // Для инициализации по клику
  }
}

export default useSound
