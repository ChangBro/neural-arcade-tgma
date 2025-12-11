import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Объединяет классы Tailwind с поддержкой условий
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
