import React from 'react'

type Div = React.HTMLAttributes<HTMLSpanElement>
const Ctx = React.createContext<{ ok: boolean; setOk: (v: boolean) => void }>({ ok: false, setOk: () => {} })

export function Avatar({ className = '', ...rest }: Div) {
  const [ok, setOk] = React.useState(false)
  return (
    <Ctx.Provider value={{ ok, setOk }}>
      <span className={'relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full ' + className} {...rest} />
    </Ctx.Provider>
  )
}

export function AvatarImage({ className = '', src, alt = '' }: React.ImgHTMLAttributes<HTMLImageElement>) {
  const { ok, setOk } = React.useContext(Ctx)
  const [failed, setFailed] = React.useState(false)
  React.useEffect(() => { setFailed(false); setOk(false) }, [src, setOk])
  if (!src || failed) return null
  return (
    <img src={src} alt={alt} onLoad={() => setOk(true)} onError={() => { setFailed(true); setOk(false) }}
      className={'absolute inset-0 h-full w-full rounded-full ' + (ok ? '' : 'opacity-0 ') + className} />
  )
}

export function AvatarFallback({ className = '', ...rest }: Div) {
  const { ok } = React.useContext(Ctx)
  if (ok) return null
  return <span className={'flex h-full w-full items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground ' + className} {...rest} />
}
