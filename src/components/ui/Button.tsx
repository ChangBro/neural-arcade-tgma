import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  color?: 'cyan' | 'orange' | 'violet' | 'emerald' | 'red'
}

/**
 * Кнопка в киберпанк стиле
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', color = 'cyan', children, ...props }, ref) => {
    const baseStyles = 'relative inline-flex items-center justify-center font-bold uppercase tracking-wider transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed'

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-4 py-2 text-sm',
      lg: 'px-6 py-3 text-base',
    }

    const colorConfig = {
      cyan: {
        bg: 'from-cyan-600 to-blue-600',
        bgHover: 'hover:from-cyan-500 hover:to-blue-500',
        border: 'border-cyan-400/50',
        text: 'text-cyan-400',
        textHover: 'hover:text-cyan-300',
        bgOutline: 'hover:bg-cyan-500/10',
      },
      orange: {
        bg: 'from-orange-600 to-red-600',
        bgHover: 'hover:from-orange-500 hover:to-red-500',
        border: 'border-orange-400/50',
        text: 'text-orange-400',
        textHover: 'hover:text-orange-300',
        bgOutline: 'hover:bg-orange-500/10',
      },
      violet: {
        bg: 'from-violet-600 to-purple-600',
        bgHover: 'hover:from-violet-500 hover:to-purple-500',
        border: 'border-violet-400/50',
        text: 'text-violet-400',
        textHover: 'hover:text-violet-300',
        bgOutline: 'hover:bg-violet-500/10',
      },
      emerald: {
        bg: 'from-emerald-600 to-teal-600',
        bgHover: 'hover:from-emerald-500 hover:to-teal-500',
        border: 'border-emerald-400/50',
        text: 'text-emerald-400',
        textHover: 'hover:text-emerald-300',
        bgOutline: 'hover:bg-emerald-500/10',
      },
      red: {
        bg: 'from-red-600 to-rose-600',
        bgHover: 'hover:from-red-500 hover:to-rose-500',
        border: 'border-red-400/50',
        text: 'text-red-400',
        textHover: 'hover:text-red-300',
        bgOutline: 'hover:bg-red-500/10',
      },
    }

    const c = colorConfig[color]

    const variantStyles = {
      default: `bg-gradient-to-r ${c.bg} ${c.bgHover} text-white border ${c.border}`,
      outline: `border ${c.border} ${c.text} ${c.textHover} ${c.bgOutline} bg-black/50`,
      ghost: `${c.text} ${c.textHover} ${c.bgOutline}`,
    }

    return (
      <button
        ref={ref}
        className={cn(baseStyles, sizeStyles[size], variantStyles[variant], className)}
        {...props}
      >
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'

export { Button }
