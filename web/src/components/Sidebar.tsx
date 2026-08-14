import { Link, useLocation } from '@redwoodjs/router'
import { useMemo } from 'react'

interface NavItem {
  to: string
  label: string
  icon: string
  desc: string
  badge?: string
}

const NAV: NavItem[] = [
  { to: '/', label: 'Studio', icon: '◫', desc: 'point · describe · rewind' },
  { to: '/golem', label: 'Golem', icon: '◇', desc: 'generate · scope · diff', badge: 'AI' },
  { to: '/document', label: 'Document', icon: '⿰', desc: 'tree · history · trace' },
  { to: '/tools', label: 'Tools', icon: '⚙', desc: 'context · inspect · debug' },
]

export function Sidebar() {
  const { pathname } = useLocation()

  const isActive = useMemo(() => {
    return (to: string) => {
      if (to === '/') return pathname === '/'
      return pathname.startsWith(to)
    }
  }, [pathname])

  return (
    <aside className="w-60 shrink-0 h-screen flex flex-col border-r border-border bg-surface">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-panel bg-accent flex items-center justify-center shadow-[0_0_16px_rgba(92,124,255,0.3)]">
            <span className="text-white text-sm font-bold">V</span>
          </div>
          <div className="flex flex-col">
            <span className="text-heading font-semibold tracking-tight text-text leading-tight">
              Valoric
            </span>
            <span className="caption">
              v0 · company os
            </span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-2 pb-2">
          <span className="label">Workspace</span>
        </div>
        {NAV.map((item) => {
          const active = isActive(item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`group flex items-center gap-3 px-3 py-2.5 rounded-card transition-all duration-fast ${
                active
                  ? 'bg-accent/10 text-accent border border-accent/20'
                  : 'text-text-dim hover:text-text hover:bg-surface-2 border border-transparent'
              }`}
            >
              <span className={`text-base leading-none w-5 text-center ${active ? 'text-accent' : 'opacity-60 group-hover:opacity-100'}`}>
                {item.icon}
              </span>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-label font-medium leading-tight truncate">
                  {item.label}
                </span>
                <span className="caption leading-tight truncate">
                  {item.desc}
                </span>
              </div>
              {item.badge && (
                <span className="px-1.5 py-0.5 text-[9px] font-mono font-medium bg-amber/10 text-amber border border-amber/20 rounded-control">
                  {item.badge}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Status */}
      <div className="px-4 py-4 border-t border-border space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
          <span className="caption">
            kernel live · local-first
          </span>
        </div>
        <div className="caption">
          append-only · infinite history
        </div>
        <div className="pt-2 border-t border-border">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-accent" />
            <span className="caption">
              TEA kernel · WASM-ready
            </span>
          </div>
        </div>
      </div>
    </aside>
  )
}
