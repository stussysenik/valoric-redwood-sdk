import type { GenerationResult, DiffEntry, State } from '../../core/types'
import { computeDiff } from '../../core/generation'

interface DiffViewProps {
  generation: GenerationResult | null
  currentState: State
  onAccept: () => void
  onReject: () => void
}

export function DiffView({ generation, currentState, onAccept, onReject }: DiffViewProps) {
  if (!generation) return null

  const diff: DiffEntry[] = computeDiff(currentState, generation.ops)

  return (
    <div className="px-4 py-3 border-t border-dark-gray space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[10px] font-semibold text-silver uppercase tracking-wider">Diff Preview</h3>
        <span className="text-[10px] font-mono text-blue">{diff.length} changes</span>
      </div>

      {/* Diff entries */}
      <div className="max-h-40 overflow-y-auto space-y-1 rounded-md bg-black border border-dark-gray p-2">
        {diff.length === 0 ? (
          <p className="text-[10px] text-light-silver text-center py-2">No changes</p>
        ) : (
          diff.slice(0, 20).map((entry, idx) => (
            <div key={idx} className="flex items-center gap-2 text-[10px] font-mono">
              <span className={`w-3 text-center ${entry.after !== null && entry.before === null ? 'text-green' : entry.after === null ? 'text-red' : 'text-amber'}`}>
                {entry.after !== null && entry.before === null ? '+' : entry.after === null ? '−' : '~'}
              </span>
              <span className="text-silver truncate flex-1">{entry.path}</span>
              <span className="text-light-silver">{entry.field}:</span>
              <span className="text-red/70">{entry.before ?? '∅'}</span>
              <span className="text-silver">→</span>
              <span className="text-green/70">{entry.after ?? '∅'}</span>
            </div>
          ))
        )}
        {diff.length > 20 && (
          <p className="text-[10px] text-light-silver text-center pt-1">
            +{diff.length - 20} more changes
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={onAccept}
          className="flex-1 px-3 py-1.5 text-[10px] font-medium rounded bg-green/10 border border-green/30 text-green hover:bg-green/20 transition-colors"
        >
          ✓ Accept & Commit
        </button>
        <button
          onClick={onReject}
          className="flex-1 px-3 py-1.5 text-[10px] font-medium rounded bg-red/10 border border-red/30 text-red hover:bg-red/20 transition-colors"
        >
          ✗ Reject
        </button>
      </div>
    </div>
  )
}
