import { Link, useLocation } from '@redwoodjs/router'
import { useMemo, useState } from 'react'
import { useProjects } from '../context/ProjectContext.ts'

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
  { to: '/code', label: 'Code', icon: '⿻', desc: 'generate · preview · export' },
  { to: '/document', label: 'Document', icon: '⿰', desc: 'tree · history · trace' },
  { to: '/tools', label: 'Tools', icon: '⚙', desc: 'context · inspect · debug' },
]

export function Sidebar() {
  const { pathname } = useLocation()
  const { projects, activeProjectId, selectProject, newProject } = useProjects()
  const [showProjects, setShowProjects] = useState(false)
  const [newName, setNewName] = useState('')

  const isActive = useMemo(() => {
    return (to: string) => {
      if (to === '/') return pathname === '/'
      return pathname.startsWith(to)
    }
  }, [pathname])

  const activeProject = projects.find(p => p.id === activeProjectId)

  const handleCreate = () => {
    const name = newName.trim()
    if (!name) return
    newProject(name)
    setNewName('')
    setShowProjects(false)
  }

  return (
    <aside className="w-64 shrink-0 h-screen flex flex-col border-r border-border bg-surface">
      {/* Brand */}
      <div className="px-5 py-6 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-panel bg-accent flex items-center justify-center shadow-[0_0_18px_color-mix(in_oklch,var(--color-accent)_32%,transparent)]">
            <span className="text-white text-sm font-bold tracking-tighter">V/</span>
          </div>
          <div className="flex flex-col">
            <span className="text-heading font-semibold tracking-tight text-text leading-tight">
              Valoric<span className="text-accent">.</span>
            </span>
            <span className="caption">
              v0 · company os
            </span>
          </div>
        </div>
      </div>

      {/* Project Switcher */}
      <div className="px-3 py-3 border-b border-border">
        <button
          onClick={() => setShowProjects(!showProjects)}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-card bg-surface-2 border border-border hover:border-border- transition-all duration-fast"
        >
          <div className="w-2 h-2 rounded-full bg-green" />
          <span className="text-label font-medium text-text truncate flex-1 text-left">
            {activeProject?.name || 'Select project'}
          </span>
          <span className="caption text-text-dim">{showProjects ? '▲' : '▼'}</span>
        </button>

        {showProjects && (
          <div className="mt-2 rounded-card border border-border bg-surface-2 overflow-hidden">
            <div className="max-h-32 overflow-y-auto divide-y divide-border">
              {projects.map(p => (
                <button
                  key={p.id}
                  onClick={() => { selectProject(p.id); setShowProjects(false) }}
                  className={`w-full text-left px-3 py-2 text-xs font-mono truncate transition-colors duration-fast ${
                    p.id === activeProjectId ? 'bg-accent/10 text-accent' : 'text-text-dim hover:bg-surface hover:text-text'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <div className="border-t border-border p-2 space-y-1">
              <input
                type="text"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleCreate()}
                placeholder="New project name..."
                className="w-full bg-bg border border-border rounded-control px-2 py-1 text-xs text-near-white placeholder:text-text-faint outline-none focus:border-accent transition-colors"
              />
              <button
                onClick={handleCreate}
                disabled={!newName.trim()}
                className="w-full px-2 py-1 text-[10px] font-mono rounded-control bg-accent/10 text-accent border border-accent/20 hover:bg-accent/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                + New Project
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-2 pb-3 flex items-center justify-between">
          <span className="label">Workspace</span>
          <span className="caption">01 / 05</span>
        </div>
        {NAV.map((item) => {
          const active = isActive(item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`group flex items-center gap-3 px-3 py-3 rounded-card transition-all duration-fast ${
                active
                  ? 'bg-accent/10 text-accent border border-accent/20'
                  : 'text-text-dim hover:text-text hover:bg-surface-2 border border-transparent'
              }`}
            >
              <span className={`text-base leading-none w-5 text-center font-mono ${active ? 'text-accent' : 'opacity-60 group-hover:opacity-100'}`}>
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
        <div className="caption flex items-center justify-between">
            <span>append-only</span><span>∞ history</span>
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
