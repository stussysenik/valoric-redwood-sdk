import type { ReactNode } from 'react'
import { Sidebar } from '../components/Sidebar'

interface ConsoleLayoutProps {
  children?: ReactNode
}

const ConsoleLayout = ({ children }: ConsoleLayoutProps) => {
  return (
    <div className="app-shell h-screen flex">
      <Sidebar />
      <main className="flex-1 overflow-hidden flex flex-col">
        <header className="app-topbar px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="caption">VALORIC / WORKSPACE</span>
            <span className="text-text-faint">·</span>
            <span className="text-label text-text">Company OS</span>
          </div>
          <div className="flex items-center gap-5">
            <span className="caption">⌘ K <span className="text-text-dim">command palette</span></span>
            <span className="flex items-center gap-2 caption"><span className="w-1.5 h-1.5 rounded-full bg-green" /> local kernel</span>
          </div>
        </header>
        {children}
      </main>
    </div>
  )
}

export default ConsoleLayout
