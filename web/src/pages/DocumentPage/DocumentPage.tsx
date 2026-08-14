// Document — tree · history · trace.
// Full document tree view with commit history and traceability.

import { useValoric } from 'src/hooks/useValoric';
import type { AppState } from 'src/core/types';

/* ------------------------------------------------------------------ */
/*  Document Tree                                                      */
/* ------------------------------------------------------------------ */

function DocumentTree({ state }: { state: AppState }) {
  const paths = Object.keys(state.doc).slice().sort();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
          Document Tree
        </h2>
        <span className="text-xs text-light-silver font-mono">
          {paths.length} {paths.length === 1 ? 'node' : 'nodes'}
        </span>
      </div>
      <div className="rounded-lg border border-dark-gray bg-near-black overflow-hidden">
        {paths.length === 0 ? (
          <div className="p-6 text-center text-xs text-light-silver">
            Empty document — go to Studio to place nodes or Golem to generate.
          </div>
        ) : (
          <div className="divide-y divide-dark-gray">
            {paths.map((path) => (
              <div
                key={path}
                className="px-4 py-3 hover:bg-blue-bg transition-colors duration-100"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono text-blue">{path}</span>
                  <span className="text-[10px] font-mono text-light-silver">
                    {Object.keys(state.doc[path]).length} fields
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(state.doc[path]).map(([k, v]) => (
                    <span
                      key={k}
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-dark-gray text-silver"
                    >
                      {k}: <span className="text-near-white">{v}</span>
                    </span>
                  ))}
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
/*  Commit History                                                     */
/* ------------------------------------------------------------------ */

function CommitHistory({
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
          Commit History
        </h2>
        <span className="text-xs text-light-silver font-mono">
          {state.branch.length} {state.branch.length === 1 ? 'commit' : 'commits'}
        </span>
      </div>
      <div className="rounded-lg border border-dark-gray bg-near-black overflow-hidden">
        {state.branch.length === 0 ? (
          <div className="p-6 text-center text-xs text-light-silver">
            No commits yet.
          </div>
        ) : (
          <div className="divide-y divide-dark-gray max-h-96 overflow-y-auto">
            {state.branch.map(([id, label, op]) => (
              <div
                key={id}
                onClick={() => jump(id)}
                className={`px-4 py-3 flex items-center gap-3 cursor-pointer transition-colors duration-100 ${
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
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-mono text-near-white block truncate">
                    {op}
                  </span>
                  <span className="text-[10px] font-mono text-light-silver">
                    {id.slice(0, 12)}
                  </span>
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
/*  Stats                                                              */
/* ------------------------------------------------------------------ */

function Stats({ state }: { state: AppState }) {
  const paths = Object.keys(state.doc);
  const totalFields = paths.reduce(
    (sum, p) => sum + Object.keys(state.doc[p]).length,
    0,
  );
  return (
    <div className="grid grid-cols-3 gap-3">
      <div className="rounded-lg border border-dark-gray bg-near-black p-3 text-center">
        <div className="text-lg font-bold text-blue">{paths.length}</div>
        <div className="text-[10px] font-mono text-silver">nodes</div>
      </div>
      <div className="rounded-lg border border-dark-gray bg-near-black p-3 text-center">
        <div className="text-lg font-bold text-blue">{totalFields}</div>
        <div className="text-[10px] font-mono text-silver">fields</div>
      </div>
      <div className="rounded-lg border border-dark-gray bg-near-black p-3 text-center">
        <div className="text-lg font-bold text-blue">{state.branch.length}</div>
        <div className="text-[10px] font-mono text-silver">commits</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function DocumentPage() {
  const { state, jump } = useValoric();

  if (!state)
    return (
      <div className="flex items-center justify-center h-full text-sm text-silver">
        Booting…
      </div>
    );

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <div className="max-w-4xl mx-auto flex flex-col gap-5">
        <Stats state={state} />
        <DocumentTree state={state} />
        <CommitHistory state={state} jump={jump} />
      </div>
    </div>
  );
}
