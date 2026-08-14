import { useState } from 'react'
import type { CodeOutput, CodeTarget } from '../../core/codegen'
import { CODE_TARGETS } from '../../core/codegen'

interface CodeOutputPanelProps {
  output: CodeOutput | null
  onTargetChange: (target: CodeTarget) => void
  currentTarget: CodeTarget
}

// Simple syntax highlighter — no dependencies
function highlightCode(code: string, language: string): string {
  // Escape HTML first
  let html = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

  if (language === 'typescript' || language === 'javascript') {
    // Strings
    html = html.replace(/(['"`])(.*?)\1/g, '<span class="text-green">\$1\$2\$1</span>')
    // Keywords
    html = html.replace(/\b(import|export|from|const|let|var|function|return|if|else|switch|case|default|type|interface|extends|new|this|default)\b/g, '<span class="text-blue">\$1</span>')
    // Comments
    html = html.replace(/(\/\/.*$)/gm, '<span class="text-text-faint italic">\$1</span>')
    // Numbers
    html = html.replace(/\b(\d+)\b/g, '<span class="text-amber">\$1</span>')
  } else if (language === 'css') {
    // Comments
    html = html.replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="text-text-faint italic">\$1</span>')
    // Properties
    html = html.replace(/^(\s*)([\w-]+)(\s*:)/gm, '\$1<span class="text-blue">\$2</span>\$3')
    // Values
    html = html.replace(/:\s*([^;]+);/g, ': <span class="text-green">\$1</span>;')
    // Selectors
    html = html.replace(/^([\w-]+(?:[\s>]+[\w-]+)*)\s*\{/gm, '<span class="text-accent">\$1</span> {')
  }

  return html
}

export function CodeOutputPanel({ output, onTargetChange, currentTarget }: CodeOutputPanelProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    if (!output) return
    navigator.clipboard.writeText(output.code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Target selector */}
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <span className="label">Generate Code</span>
          <span className="caption">{output?.filename || '—'}</span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {CODE_TARGETS.map((t) => (
            <button
              key={t.id}
              onClick={() => onTargetChange(t.id)}
              className={`px-2 py-1.5 text-[10px] font-mono rounded-control border transition-colors ${
                currentTarget === t.id
                  ? 'bg-accent/10 border-accent/30 text-accent'
                  : 'bg-bg border-border text-text-dim hover:border-border-strong'
              }`}
            >
              <span className="mr-1">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Code output */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {output ? (
          <pre className="rounded-panel bg-bg border border-border p-3 overflow-x-auto">
            <code
              className="text-[11px] font-mono text-text-dim leading-relaxed whitespace-pre"
              dangerouslySetInnerHTML={{ __html: highlightCode(output.code, output.language) }}
            />
          </pre>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="text-2xl mb-2 text-text-faint">⿻</div>
            <p className="text-label text-text-dim mb-1">No code generated</p>
            <p className="caption">
              Place nodes in Studio, then generate code from the document state.
            </p>
          </div>
        )}
      </div>

      {/* Actions */}
      {output && (
        <div className="px-4 py-3 border-t border-border flex gap-2">
          <button
            onClick={handleCopy}
            className="flex-1 btn-ghost text-label"
          >
            {copied ? '✓ Copied' : 'Copy'}
          </button>
          <a
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(output.code)}`}
            download={output.filename}
            className="flex-1 btn-primary text-label"
          >
            Download
          </a>
        </div>
      )}
    </div>
  )
}
