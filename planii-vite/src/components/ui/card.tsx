import React from 'react'

type Div = React.HTMLAttributes<HTMLDivElement>

export const Card = React.forwardRef<HTMLDivElement, Div>(function Card({ className = '', ...rest }, ref) {
  return <div ref={ref} className={'rounded-xl border border-border bg-card text-card-foreground shadow-sm ' + className} {...rest} />
})
export function CardHeader({ className = '', ...rest }: Div) {
  return <div className={'flex flex-col gap-4 ' + className} {...rest} />
}
export function CardContent({ className = '', ...rest }: Div) {
  return <div className={className} {...rest} />
}
