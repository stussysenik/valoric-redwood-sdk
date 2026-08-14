// Studio — point · describe · rewind.
// Canvas for placing nodes, describe panel for editing fields,
// rewind for undo/redo, data tree + history for traceability.

import { useValoric } from 'src/hooks/useValoric';
import { FIELD_BOUNDS } from 'src/core/store';
import type { AppState } from 'src/core/types';

const BOUNDED_FIELDS = Object.keys(FIELD_BOUNDS);

/* ------------------------------------------------------------------ */
/*  Canvas                                                             */
/* ------------------------------------------------------------------ */

function Canvas({
  state,
  setField,
}: {
  state: AppState;
  setField: (path: string, field: string, raw: string) => void;
}) {
  const cells = Array.from({ length: 150 }, (_, i) => i);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
          Canvas
        </h2>
        <span className="text-xs text-light-silver font-mono">
          click to place a node
        </span>
      </div>
      <div className="relative rounded-lg overflow-hidden border border-dark-gray bg-near-black">
        <div
          className="grid"
          style={{
            gridTemplateColumns: 'repeat(15, 1fr)',
            aspectRatio: '15 / 10',
          }}
        >
          {cells.map((i) => (
            <div
              key={i}
              className="border-r border-b border-dark-gray/50 hover:bg-blue-bg cursor-crosshair transition-colors duration-100"
              onClick={() => {
                const x = (i % 15) * 32;
                const y = Math.floor(i / 15) * 32;
                const path = `cell/${i}`;
                setField(path, 'x', String(x));
                setField(path, 'y', String(y));
              }}
            />
          ))}
        </div>
        <div className="absolute inset-0 pointer-events-none">
          {Object.entries(state.doc).map(([path, fields]) => {
            const x = fields.x;
            const y = fields.y;
            if (typeof x === 'number' && typeof y === 'number') {
              return (
                <div
                  key={path}
                  className="absolute w-2 h-2 rounded-full bg-blue shadow-[0_0_0_3px_rgba(94,158,255,0.2)]"
                  style={{
                    left: `${(x / 47) * 100}%`,
                    top: `${(y / 28.8) * 100}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  title={path}
                />
              );
            }
            return null;
          })}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Describe Panel                                                     */
/* ------------------------------------------------------------------ */

function Describe({
  state,
  selectField,
  setField,
  setFieldValue,
}: {
  state: AppState;
  selectField: (path: string, field: string) => void;
  setField: (path: string, field: string, raw: string) => void;
  setFieldValue: (v: string) => void;
}) {
  if (!state.selected) {
    return (
      <div className="flex flex-col gap-3">
        <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
          Describe
        </h2>
        <div className="rounded-lg border border-dark-gray bg-near-black p-4">
          <p className="text-xs text-light-silver">
            Select a node from the tree below to edit its fields.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
          Describe
        </h2>
        <span className="text-xs text-blue font-mono">{state.selected.path}</span>
      </div>
      <div className="rounded-lg border border-dark-gray bg-near-black p-4">
        <div className="flex flex-wrap gap-3">
          {BOUNDED_FIELDS.map((field) => {
            const live = state.doc[state.selected!.path]?.[field];
            if (live === undefined) return null;
            const bounds = FIELD_BOUNDS[field]!;
            const isSelected = state.selected!.field === field;
            return (
              <div key={field} className="flex flex-col gap-1">
                <label className="text-xs text-light-silver font-mono">
                  {field}
                  <span className="text-silver ml-1">
                    [{bounds.min}, {bounds.max}]
                  </span>
                </label>
                <input
                  value={state.fieldValue}
                  disabled={!isSelected}
                  onFocus={() => selectField(state.selected!.path, field)}
                  onInput={(e) =>
                    setFieldValue((e.target as HTMLInputElement).value)
                  }
                  onChange={(e) =>
                    setField(
                      state.selected!.path,
                      field,
                      (e.target as HTMLInputElement).value,
                    )
                  }
                  className={`bg-black border rounded px-2 py-1.5 w-20 text-sm font-mono text-near-white outline-none transition-all duration-100 ${
                    isSelected
                      ? 'border-blue shadow-[0_0_0_2px_rgba(94,158,255,0.15)]'
                      : 'border-dark-gray opacity-50'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Rewind Panel                                                       */
/* ------------------------------------------------------------------ */

function Rewind({
  state,
  undo,
  redo,
  clearError,
}: {
  state: AppState;
  undo: () => void;
  redo: () => void;
  clearError: () => void;
}) {
  const idx = state.branch.findIndex(([id]) => id === state.head);
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
        Rewind
      </h2>
      <div className="rounded-lg border border-dark-gray bg-near-black p-4">
        <div className="flex items-center gap-3">
          <button
            onClick={undo}
            disabled={!state.canUndo}
            className="px-3 py-1.5 text-xs font-medium rounded bg-dark-gray text-near-white border border-mid-gray hover:border-silver disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-100"
          >
            ← Undo
          </button>
          <button
            onClick={redo}
            disabled={!state.canRedo}
            className="px-3 py-1.5 text-xs font-medium rounded bg-dark-gray text-near-white border border-mid-gray hover:border-silver disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-100"
          >
            Redo →
          </button>
          <span className="ml-auto text-xs text-silver font-mono">
            {idx >= 0 ? `commit ${idx + 1} / ${state.branch.length}` : 'head'}
          </span>
        </div>
        {state.error && (
          <div
            className="mt-3 px-3 py-2 rounded bg-red-bg border border-red/20 text-xs text-red cursor-pointer hover:bg-red/15 transition-colors duration-100"
            onClick={clearError}
            title="click to dismiss"
          >
            {state.error}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Data Tree                                                          */
/* ------------------------------------------------------------------ */

function DataTree({
  state,
  selectField,
}: {
  state: AppState;
  selectField: (path: string, field: string) => void;
}) {
  const paths = Object.keys(state.doc).slice().sort();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
          Document
        </h2>
        <span className="text-xs text-light-silver font-mono">
          {paths.length} {paths.length === 1 ? 'node' : 'nodes'}
        </span>
      </div>
      <div className="rounded-lg border border-dark-gray bg-near-black overflow-hidden">
        {paths.length === 0 ? (
          <div className="p-4 text-xs text-light-silver">
            Empty document — place a node on the canvas to begin.
          </div>
        ) : (
          <div className="divide-y divide-dark-gray">
            {paths.map((path) => (
              <div
                key={path}
                onClick={() => {
                  const firstField = Object.keys(state.doc[path]!)[0];
                  if (firstField) selectField(path, firstField);
                }}
                className="px-4 py-2.5 hover:bg-blue-bg cursor-pointer transition-colors duration-100"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-blue">{path}</span>
                  <div className="flex gap-3">
                    {Object.entries(state.doc[path]!).map(([k, v]) => (
                      <span key={k} className="text-xs font-mono">
                        <span className="text-silver">{k}:</span>{' '}
                        <span className="text-near-white">{v}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  History Panel                                                      */
/* ------------------------------------------------------------------ */

function History({
  state,
  jump,
}: {
  state: AppState;
  jump: (versionId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
          History
        </h2>
        <span className="text-xs text-light-silver font-mono">
          {state.branch.length} {state.branch.length === 1 ? 'commit' : 'commits'}
        </span>
      </div>
      <div className="rounded-lg border border-dark-gray bg-near-black overflow-hidden">
        {state.branch.length === 0 ? (
          <div className="p-4 text-xs text-light-silver">No commits yet.</div>
        ) : (
          <div className="divide-y divide-dark-gray max-h-48 overflow-y-auto">
            {state.branch.map(([id, label, op]) => (
              <div
                key={id}
                onClick={() => jump(id)}
                className={`px-4 py-2 flex items-center gap-3 cursor-pointer transition-colors duration-100 ${
                  id === state.head
                    ? 'bg-blue-bg hover:bg-blue-bg-hover'
                    : 'hover:bg-dark-gray/50'
                }`}
              >
                <span
                  className={`text-xs ${
                    id === state.head ? 'text-blue' : 'text-silver'
                  }`}
                >
                  {id === state.head ? '◆' : '◇'}
                </span>
                <span className="text-xs font-mono text-near-white flex-1">
                  {op}
                </span>
                <span className="text-xs font-mono text-light-silver">
                  {id.slice(0, 8)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function StudioPage() {
  const {
    state,
    selectField,
    setField,
    undo,
    redo,
    jump,
    clearError,
    setFieldValue,
  } = useValoric();

  if (!state)
    return (
      <div className="flex items-center justify-center h-full text-sm text-silver">
        Booting…
      </div>
    );
  if (state.status === 'booting')
    return (
      <div className="flex items-center justify-center h-full text-sm text-silver">
        Booting kernel…
      </div>
    );
  if (state.status === 'error' && state.bootError)
    return (
      <div className="flex items-center justify-center h-full text-sm text-red">
        Kernel boot failed: {state.bootError}
      </div>
    );

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <div className="max-w-5xl mx-auto flex flex-col gap-5">
        <Canvas state={state} setField={setField} />
        <Describe
          state={state}
          selectField={selectField}
          setField={setField}
          setFieldValue={setFieldValue}
        />
        <Rewind state={state} undo={undo} redo={redo} clearError={clearError} />
        <div className="grid grid-cols-2 gap-5">
          <DataTree state={state} selectField={selectField} />
          <History state={state} jump={jump} />
        </div>
      </div>
    </div>
  );
}
