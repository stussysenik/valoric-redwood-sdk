import type { ReactNode } from 'react'

// Minimal dependency-free markdown renderer.
// Handles: headers, bold, italic, code blocks, inline code, lists, links, paragraphs.

interface MDNode {
  type: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'ul' | 'ol' | 'code' | 'hr'
  content: string
  items?: string[]
  lang?: string
}

function parseMarkdown(md: string): MDNode[] {
  const lines = md.split('\n')
  const nodes: MDNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Empty line
    if (line.trim() === '') {
      i++
      continue
    }

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      nodes.push({ type: 'hr', content: '' })
      i++
      continue
    }

    // Headers
    const hMatch = line.match(/^(#{1,6})\s+(.*)$/)
    if (hMatch) {
      nodes.push({ type: `h${hMatch[1].length}` as MDNode['type'], content: hMatch[2] })
      i++
      continue
    }

    // Code block
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim()
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      i++ // skip closing ```
      nodes.push({ type: 'code', content: codeLines.join('\n'), lang })
      continue
    }

    // Unordered list
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ''))
        i++
      }
      nodes.push({ type: 'ul', content: '', items })
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ''))
        i++
      }
      nodes.push({ type: 'ol', content: '', items })
      continue
    }

    // Paragraph
    nodes.push({ type: 'p', content: line })
    i++
  }

  return nodes
}

function inlineRender(text: string): ReactNode[] {
  const result: ReactNode[] = []
  // Process bold, italic, inline code
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let key = 0

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result.push(text.slice(lastIndex, match.index))
    }
    if (match[2]) {
      result.push(<strong key={key++} className="font-semibold text-near-white">{match[2]}</strong>)
    } else if (match[3]) {
      result.push(<em key={key++} className="italic text-silver">{match[3]}</em>)
    } else if (match[4]) {
      result.push(
        <code key={key++} className="px-1 py-0.5 rounded bg-dark-gray text-blue font-mono text-xs">
          {match[4]}
        </code>
      )
    }
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    result.push(text.slice(lastIndex))
  }

  return result
}

export function Markdown({ content }: { content: string }) {
  const nodes = parseMarkdown(content)

  return (
    <div className="space-y-2">
      {nodes.map((node, idx) => {
        switch (node.type) {
          case 'h1':
            return <h1 key={idx} className="text-lg font-bold text-near-white">{inlineRender(node.content)}</h1>
          case 'h2':
            return <h2 key={idx} className="text-base font-bold text-near-white">{inlineRender(node.content)}</h2>
          case 'h3':
            return <h3 key={idx} className="text-sm font-bold text-blue">{inlineRender(node.content)}</h3>
          case 'h4':
          case 'h5':
          case 'h6':
            return <h4 key={idx} className="text-xs font-semibold text-silver">{inlineRender(node.content)}</h4>
          case 'p':
            return <p key={idx} className="text-xs text-light-silver leading-relaxed">{inlineRender(node.content)}</p>
          case 'ul':
            return (
              <ul key={idx} className="list-disc list-inside space-y-0.5">
                {node.items?.map((item, i) => (
                  <li key={i} className="text-xs text-light-silver">{inlineRender(item)}</li>
                ))}
              </ul>
            )
          case 'ol':
            return (
              <ol key={idx} className="list-decimal list-inside space-y-0.5">
                {node.items?.map((item, i) => (
                  <li key={i} className="text-xs text-light-silver">{inlineRender(item)}</li>
                ))}
              </ol>
            )
          case 'code':
            return (
              <pre key={idx} className="rounded-md bg-black border border-dark-gray p-3 overflow-x-auto">
                <code className="text-xs font-mono text-light-silver whitespace-pre">{node.content}</code>
              </pre>
            )
          case 'hr':
            return <hr key={idx} className="border-dark-gray" />
          default:
            return null
        }
      })}
    </div>
  )
}
