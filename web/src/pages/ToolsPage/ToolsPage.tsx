// Tools — context · inspect · debug.
// Kernel state viewer, document inspector, generation debugger.

import { useValoric } from 'src/hooks/useValoric';
import type { AppState } from 'src/core/types';

/* ------------------------------------------------------------------ */
/*  Kernel State                                                       */
/* ------------------------------------------------------------------ */

function KernelState({ state }: { state: AppState }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
        Kernel State
      </h2>
      <div className="rounded-lg border border-dark-gray bg-near-black overflow-hidden">
        <div className="divide-y divide-dark-gray">
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">status</span>
            <span className="text-xs font-mono text-green">{state.status}</span>
          </div>
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">head</span>
            <span className="text-xs font-mono text-near-white">
              {state.head ? state.head.slice(0, 12) : '—'}
            </span>
          </div>
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">can_undo</span>
            <span className="text-xs font-mono text-near-white">
              {String(state.canUndo)}
            </span>
          </div>
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">can_redo</span>
            <span className="text-xs font-mono text-near-white">
              {String(state.canRedo)}
            </span>
          </div>
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">is_generating</span>
            <span className="text-xs font-mono text-near-white">
              {String(state.isGenerating)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Generation Params                                                  */
/* ------------------------------------------------------------------ */

function GenerationDebugger({ state }: { state: AppState }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
        Generation Config
      </h2>
      <div className="rounded-lg border border-dark-gray bg-near-black overflow-hidden">
        <div className="divide-y divide-dark-gray">
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">scope</span>
            <span className="text-xs font-mono text-blue">{state.generationParams.scope}</span>
          </div>
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">length</span>
            <span className="text-xs font-mono text-blue">{state.generationParams.length}</span>
          </div>
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">mode</span>
            <span className="text-xs font-mono text-blue">{state.generationParams.mode}</span>
          </div>
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">pending</span>
            <span className="text-xs font-mono text-near-white">
              {state.pendingGeneration ? state.pendingGeneration.id.slice(0, 8) : '—'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Chat Stats                                                         */
/* ------------------------------------------------------------------ */

function ChatStats({ state }: { state: AppState }) {
  const userMsgs = state.chatMessages.filter((m) => m.role === 'user').length;
  const assistantMsgs = state.chatMessages.filter((m) => m.role === 'assistant').length;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
        Chat Stats
      </h2>
      <div className="rounded-lg border border-dark-gray bg-near-black overflow-hidden">
        <div className="divide-y divide-dark-gray">
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">user msgs</span>
            <span className="text-xs font-mono text-near-white">{userMsgs}</span>
          </div>
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">assistant msgs</span>
            <span className="text-xs font-mono text-near-white">{assistantMsgs}</span>
          </div>
          <div className="px-4 py-2 flex items-center justify-between">
            <span className="text-xs font-mono text-silver">total</span>
            <span className="text-xs font-mono text-blue">{state.chatMessages.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Raw State                                                          */
/* ------------------------------------------------------------------ */

function RawState({ state }: { state: AppState }) {
  const rawDoc = JSON.stringify(state.doc, null, 2);
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xs font-medium text-silver uppercase tracking-wider">
        Raw Document State
      </h2>
      <div className="rounded-lg border border-dark-gray bg-near-black p-4 overflow-x-auto">
        <pre className="text-[10px] font-mono text-light-silver whitespace-pre">
          {rawDoc}
        </pre>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function ToolsPage() {
  const { state } = useValoric();

  if (!state)
    return (
      <div className="flex items-center justify-center h-full text-sm text-silver">
        Booting…
      </div>
    );

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <div className="max-w-4xl mx-auto flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-5">
          <KernelState state={state} />
          <GenerationDebugger state={state} />
        </div>
        <ChatStats state={state} />
        <RawState state={state} />
      </div>
    </div>
  );
}
