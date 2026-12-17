import React from 'react'

export function Badge({ className = '', variant = 'default', ...rest }: React.HTMLAttributes<HTMLSpanElement> & { variant?: 'default' | 'secondary' }) {
  const tone = variant === 'secondary' ? 'bg-secondary text-secondary-foreground' : 'bg-primary text-primary-foreground'
  return <span data-slot="badge" className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${tone} ${className}`} {...rest} />
}
