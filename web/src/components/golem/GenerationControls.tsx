import type { GenerationParams, GenerationResult, DiffEntry } from '../../core/types'
import { computeDiff } from '../../core/generation'
import type { State } from '../../core/types'

interface GenerationControlsProps {
  params: GenerationParams
  onParamsChange: (p: Partial<GenerationParams>) => void
}

export function GenerationControls({ params, onParamsChange }: GenerationControlsProps) {
  return (
    <div className="px-4 py-3 border-b border-dark-gray space-y-3">
      <h3 className="text-[10px] font-semibold text-silver uppercase tracking-wider">Generation Controls</h3>

      {/* Scope */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-mono text-silver">scope</label>
          <span className="text-[10px] font-mono text-blue">{params.scope}</span>
        </div>
        <input
          type="range"
          min={1}
          max={1000}
          value={params.scope}
          onChange={(e) => onParamsChange({ scope: parseInt(e.target.value) })}
          className="w-full h-1 bg-dark-gray rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue"
        />
        <div className="flex justify-between text-[9px] font-mono text-light-silver">
          <span>1</span>
          <span>1000</span>
        </div>
      </div>

      {/* Length */}
      <div className="space-y-1">
        <label className="text-[10px] font-mono text-silver">length</label>
        <div className="grid grid-cols-3 gap-1">
          {(['simple', 'moderate', 'complex'] as const).map((len) => (
            <button
              key={len}
              onClick={() => onParamsChange({ length: len })}
              className={`px-2 py-1 text-[10px] font-mono rounded border transition-colors ${
                params.length === len
                  ? 'bg-blue/10 border-blue/30 text-blue'
                  : 'bg-black border-dark-gray text-silver hover:border-mid-gray'
              }`}
            >
              {len}
            </button>
          ))}
        </div>
      </div>

      {/* Mode */}
      <div className="space-y-1">
        <label className="text-[10px] font-mono text-silver">mode</label>
        <div className="grid grid-cols-2 gap-1">
          {(['greenfield', 'brownfield'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => onParamsChange({ mode })}
              className={`px-2 py-1 text-[10px] font-mono rounded border transition-colors ${
                params.mode === mode
                  ? 'bg-blue/10 border-blue/30 text-blue'
                  : 'bg-black border-dark-gray text-silver hover:border-mid-gray'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
