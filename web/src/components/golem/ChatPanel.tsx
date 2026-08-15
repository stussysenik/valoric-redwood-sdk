import { useState, useRef, useEffect } from 'react'
import type { ChatMessage, AppState } from '../../core/types'
import { Markdown } from './Markdown.ts'

interface ChatPanelProps {
  messages: ReadonlyArray<ChatMessage>
  isGenerating: boolean
  onSend: (content: string) => void
  onClear: () => void
}

export function ChatPanel({ messages, isGenerating, onSend, onClear }: ChatPanelProps) {
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = () => {
    if (!input.trim() || isGenerating) return
    onSend(input)
    setInput('')
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-dark-gray">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-amber" />
          <h2 className="text-xs font-semibold text-near-white uppercase tracking-wider">Golem</h2>
          <span className="text-[10px] font-mono text-silver">AI generation panel</span>
        </div>
        <button
          onClick={onClear}
          className="text-[10px] font-mono text-silver hover:text-near-white transition-colors"
        >
          clear
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="text-2xl mb-2">◇</div>
            <p className="text-xs text-silver mb-1">Golem ready</p>
            <p className="text-[10px] text-light-silver max-w-[200px]">
              Describe what you want to generate. Try "create 5 nodes" or "grid 3x3".
            </p>
          </div>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 ${
                msg.role === 'user'
                  ? 'bg-blue/10 border border-blue/20'
                  : 'bg-dark-gray/50 border border-dark-gray'
              }`}
            >
              {msg.role === 'assistant' ? (
                <Markdown content={msg.content} />
              ) : (
                <p className="text-xs text-near-white">{msg.content}</p>
              )}
              {msg.streaming && (
                <span className="inline-block w-1.5 h-3 bg-blue animate-pulse ml-0.5 align-middle" />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-dark-gray">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Describe what to generate..."
            disabled={isGenerating}
            className="flex-1 bg-black border border-dark-gray rounded-md px-3 py-2 text-xs text-near-white placeholder:text-silver/50 outline-none focus:border-blue/50 transition-colors disabled:opacity-50"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isGenerating}
            className="px-3 py-2 bg-blue/10 border border-blue/30 rounded-md text-xs font-medium text-blue hover:bg-blue/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {isGenerating ? '...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  )
}
