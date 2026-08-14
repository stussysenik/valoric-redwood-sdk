import type { ReactNode } from 'react'
import { Sidebar } from '../components/Sidebar'

interface ConsoleLayoutProps {
  children?: ReactNode
}

const ConsoleLayout = ({ children }: ConsoleLayoutProps) => {
  return (
    <div className="h-screen flex bg-black">
      <Sidebar />
      <main className="flex-1 overflow-hidden flex flex-col">
        {children}
      </main>
    </div>
  )
}

export default ConsoleLayout
