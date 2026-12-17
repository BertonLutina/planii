import React from 'react'

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'default' | 'sm' | 'icon'
}

const VARIANTS = {
  default: 'border border-transparent bg-primary text-primary-foreground hover:opacity-90',
  outline: 'border border-border bg-card text-foreground hover:bg-muted',
  ghost: 'border border-transparent bg-transparent text-foreground hover:bg-muted',
}
const SIZES = { default: 'h-9 px-4 text-sm', sm: 'h-8 px-3 text-sm', icon: 'h-9 w-9' }

export function Button({ className = '', variant = 'default', size = 'default', type = 'button', ...rest }: Props) {
  return (
    <button type={type}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium transition disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest} />
  )
}
