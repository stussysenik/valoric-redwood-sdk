// Studio — point · describe · rewind.
// Canvas for placing nodes, describe panel for editing fields,
// rewind for undo/redo, data tree + history for traceability.
// Supports 1000+ nodes via virtualized canvas and data tree.

import { useState, useRef, useCallback } from 'react';
import { useValoric } from 'src/hooks/useValoric';
import { FIELD_BOUNDS } from 'src/core/store';
import type { AppState } from 'src/core/types';

const BOUNDED_FIELDS = Object.keys(FIELD_BOUNDS);

/* ------------------------------------------------------------------ */
/*  Canvas                                                             */
/* ------------------------------------------------------------------ */

const CANVAS_SIZE = 4000;
const GRID_SPACING = 32;
const NODE_THRESHOLD = 50; // switch to virtualized rendering above this

function Canvas({
  state,
  setField,
  selectField,
}: {
  state: AppState;
  setField: (path: string, field: string, raw: string) => void;
  selectField: (path: string, field: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ left: 0, top: 0, width: 600, height: 400 });
  const nodeCount = Object.keys(state.doc).length;

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    setScroll({
      left: el.scrollLeft,
      top: el.scrollTop,
      width: el.clientWidth,
      height: el.clientHeight,
    });
  }, []);

  // Virtualize: only render nodes within the visible region + buffer.
  // For small documents, render everything (simpler, no edge cases).
  const BUFFER = 200;
  const visibleEntries = nodeCount > NODE_THRESHOLD
    ? Object.entries(state.doc).filter(([, fields]) => {
        if (typeof fields.x !== 'number' || typeof fields.y !== 'number') return false;
        return (
          fields.x >= scroll.left - BUFFER &&
          fields.x <= scroll.left + scroll.width + BUFFER &&
          fields.y >= scroll.top - BUFFER &&
          fields.y <= scroll.top + scroll.height + BUFFER
        );
      })
    : Object.entries(state.doc);

  const handleNodeClick = (path: string, fields: Record<string, number>, e: React.MouseEvent) => {
    e.stopPropagation();
    const firstField = Object.keys(fields).find(f => f !== 'x' && f !== 'y') || 'x';
    selectField(path, firstField);
  };

  const handleClick = (e: React.MouseEvent) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.round((e.clientX - rect.left + el.scrollLeft) / GRID_SPACING) * GRID_SPACING;
    const y = Math.round((e.clientY - rect.top + el.scrollTop) / GRID_SPACING) * GRID_SPACING;
    const path = `node/${x}/${y}`;
    setField(path, 'x', String(x));
    setField(path, 'y', String(y));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between">
        <div>
          <div className="caption mb-2">01 / CANVAS</div>
          <h2 className="title">Workspace</h2>
        </div>
        <span className="text-xs text-light-silver font-mono border border-border rounded-pill px-3 py-1.5">
          {nodeCount} {nodeCount === 1 ? 'node' : 'nodes'} · click to place
        </span>
      </div>
      <div className="relative rounded-panel overflow-hidden border border-border bg-near-black shadow-[0_18px_48px_color-mix(in_oklch,var(--color-bg)_55%,transparent)]">
        {nodeCount === 0 && (
          <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
            <div className="text-center">
              <div className="text-3xl mb-3 text-text-faint">◇</div>
              <p className="text-sm text-text-dim mb-1">Click anywhere to place a node</p>
              <p className="text-xs text-text-faint">Or go to Golem to generate nodes with AI</p>
            </div>
          </div>
        )}
        <div
          ref={containerRef}
          onScroll={handleScroll}
          onClick={handleClick}
          className="overflow-auto cursor-crosshair"
          style={{ maxHeight: '60vh' }}
        >
          <div
            className="relative"
            style={{
              width: CANVAS_SIZE,
              height: CANVAS_SIZE,
              backgroundImage:
                'linear-gradient(var(--color-border) 1px, transparent 1px), linear-gradient(90deg, var(--color-border) 1px, transparent 1px)',
              backgroundSize: `${GRID_SPACING}px ${GRID_SPACING}px`,
              backgroundColor: 'color-mix(in oklch, var(--color-bg) 92%, var(--color-accent))',
            }}
          >
            {visibleEntries.map(([path, fields]) => {
              if (typeof fields.x !== 'number' || typeof fields.y !== 'number') return null;
              const nodeId = path.split('/').pop()?.slice(0, 6) ?? '?';
              return (
                <div
                  key={path}
                  className="absolute group cursor-pointer transition-transform hover:scale-110"
                  style={{
                    left: fields.x,
                    top: fields.y,
                    transform: 'translate(-50%, -50%)',
                  }}
                  onClick={(e) => handleNodeClick(path, fields, e)}
                  title={path}
                >
                  <div className="w-2.5 h-2.5 rounded-full bg-accent node-pulse" />
                  <span className="absolute top-full left-1/2 -translate-x-1/2 mt-0.5 text-[8px] font-mono text-text-faint opacity-0 group-hover:opacity-100 whitespace-nowrap pointer-events-none">
                    {nodeId}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-4 caption"><span className="text-accent">●</span> {nodeCount} active · 32px grid · click nodes to edit</div>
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
        <div><div className="caption mb-2">02 / DESCRIBE</div><h2 className="heading">Describe node</h2></div>
        <div className="rounded-lg border border-dark-gray bg-near-black p-4">
          <p className="body">
            Select a node below to inspect and edit its bounded fields.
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
                  aria-label={`${field} value`}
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
        <div><div className="caption mb-2">03 / REWIND</div><h2 className="heading">Timeline control</h2></div>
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
          <button
            type="button"
            className="mt-3 px-3 py-2 rounded bg-red-bg border border-red/20 text-xs text-red cursor-pointer hover:bg-red/15 transition-colors duration-100"
            onClick={clearError}
            title="click to dismiss"
          >
            {state.error}
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Data Tree                                                          */
/* ------------------------------------------------------------------ */

const ROW_HEIGHT = 36;
const ROW_BUFFER = 8;

function DataTree({
  state,
  selectField,
}: {
  state: AppState;
  selectField: (path: string, field: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const paths = Object.keys(state.doc).slice().sort();
  const totalRows = paths.length;
  const containerHeight = Math.min(totalRows * ROW_HEIGHT, 360);

  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - ROW_BUFFER);
  const visibleCount = Math.ceil(containerHeight / ROW_HEIGHT) + ROW_BUFFER * 2;
  const endIdx = Math.min(totalRows, startIdx + visibleCount);
  const visiblePaths = paths.slice(startIdx, endIdx);
  const offsetY = startIdx * ROW_HEIGHT;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div><div className="caption mb-2">04 / DOCUMENT</div><h2 className="heading">Data tree</h2></div>
        <span className="text-xs text-light-silver font-mono">
          {totalRows} {totalRows === 1 ? 'node' : 'nodes'}
        </span>
      </div>
      <div className="rounded-lg border border-dark-gray bg-near-black overflow-hidden">
        {totalRows === 0 ? (
          <div className="p-4 text-xs text-light-silver">
            Empty document — place a node on the canvas to begin.
          </div>
        ) : (
          <div
            ref={containerRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            className="overflow-y-auto"
            style={{ height: containerHeight }}
          >
            <div style={{ height: totalRows * ROW_HEIGHT, position: 'relative' }}>
              <div style={{ position: 'absolute', top: offsetY, left: 0, right: 0 }}>
                {visiblePaths.map((path) => (
                  <div
                    key={path}
                    role="button"
                    tabIndex={0}
                    aria-label={`Select ${path}`}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') event.currentTarget.click()
                    }}
                    onClick={() => {
                      const firstField = Object.keys(state.doc[path]!)[0];
                      if (firstField) selectField(path, firstField);
                    }}
                    className="px-4 hover:bg-blue-bg cursor-pointer transition-colors duration-100 flex items-center justify-between"
                    style={{ height: ROW_HEIGHT }}
                  >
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
                ))}
              </div>
            </div>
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
        <div><div className="caption mb-2">05 / TRACE</div><h2 className="heading">Commit history</h2></div>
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
          <button
            type="button"
            key={id}
            className={`w-full text-left px-4 py-2 flex items-center gap-3 cursor-pointer transition-colors duration-100 ${
              id === state.head
                ? 'bg-blue-bg hover:bg-blue-bg-hover'
                : 'hover:bg-dark-gray/50'
            }`}
            aria-label={`Jump to ${op}`}
            onClick={() => jump(id)}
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
              </button>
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
    <div className="h-full overflow-y-auto px-8 py-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-8">
        <div className="flex items-end justify-between border-b border-border pb-6">
          <div><div className="caption mb-3">STUDIOPOINT · LIVE SURFACE</div><h1 className="display">Shape the system.</h1><p className="body mt-2 max-w-xl">Place a point, give it meaning, and keep every change reversible.</p></div>
          <div className="text-right"><div className="caption">HEAD</div><div className="mono mt-1">{state.head ? state.head.slice(0, 8) : '—'}</div></div>
        </div>
        <Canvas state={state} setField={setField} selectField={selectField} />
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
