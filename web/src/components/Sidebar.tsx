import { Link, useLocation } from '@redwoodjs/router'
import { useMemo } from 'react'

interface NavItem {
  to: string
  label: string
  icon: string
  desc: string
}

const NAV: NavItem[] = [
  { to: '/', label: 'Studio', icon: '◫', desc: 'point · describe · rewind' },
  { to: '/golem', label: 'Golem', icon: '◇', desc: 'generate · scope · diff' },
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
    <aside className="w-56 shrink-0 h-screen flex flex-col border-r border-dark-gray bg-near-black">
      <div className="px-4 py-4 border-b border-dark-gray">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-blue flex items-center justify-center shadow-[0_0_12px_rgba(94,158,255,0.3)]">
            <span className="text-black text-sm font-bold">V</span>
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-near-white leading-tight">
              Valoric
            </span>
            <span className="text-[10px] text-silver font-mono leading-tight">
              v0 · company os
            </span>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
        {NAV.map((item) => {
          const active = isActive(item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-all duration-100 ${
                active
                  ? 'bg-blue-bg text-blue'
                  : 'text-silver hover:text-near-white hover:bg-dark-gray/60'
              }`}
            >
              <span className="text-base leading-none w-5 text-center opacity-70 group-hover:opacity-100">
                {item.icon}
              </span>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-medium leading-tight truncate">
                  {item.label}
                </span>
                <span className="text-[10px] font-mono opacity-50 leading-tight truncate">
                  {item.desc}
                </span>
              </div>
            </Link>
          )
        })}
      </nav>

      <div className="px-4 py-3 border-t border-dark-gray">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
          <span className="text-[10px] font-mono text-silver">
            kernel live · local-first
          </span>
        </div>
        <div className="mt-1.5 text-[10px] font-mono text-light-silver">
          append-only · infinite history
        </div>
      </div>
    </aside>
  )
}
