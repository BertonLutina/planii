import React from 'react'

const Ctx = React.createContext<{ value: string; set: (v: string) => void }>({ value: '', set: () => {} })

export function Tabs({ value, onValueChange, className = '', children }: { value: string; onValueChange: (v: string) => void; className?: string; children: React.ReactNode }) {
  return <Ctx.Provider value={{ value, set: onValueChange }}><div className={'flex ' + className}>{children}</div></Ctx.Provider>
}

export function TabsList({ className = '', ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  // Flèches gauche/droite : passage d'un onglet à l'autre (motif ARIA « tabs »).
  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0) return
    e.preventDefault()
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]
    next.focus()
    next.click()
  }
  return <div role="tablist" onKeyDown={onKeyDown} className={'inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-muted p-1 ' + className} {...rest} />
}

export function TabsTrigger({ value, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { value: string }) {
  const tabs = React.useContext(Ctx)
  const on = tabs.value === value
  return (
    <button type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => tabs.set(value)}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border-0 px-3 py-1.5 text-sm font-medium ${on ? 'bg-card text-foreground shadow-sm' : 'bg-transparent text-muted-foreground'} ${className}`}
      {...rest} />
  )
}
