// Golem — generate · scope · diff.
// AI chat panel with streaming responses, generation controls,
// and brownfield diff preview with accept/reject.

import { useState, useRef, useEffect } from 'react';
import { useValoric } from 'src/hooks/useValoric';
import { Markdown } from 'src/components/golem/Markdown';
import type { AppState, DiffEntry } from 'src/core/types';
import { computeDiff } from 'src/core/generation';

/* ------------------------------------------------------------------ */
/*  Diff Preview                                                       */
/* ------------------------------------------------------------------ */

function DiffPreview({
  state,
  onAccept,
  onReject,
}: {
  state: AppState;
  onAccept: () => void;
  onReject: () => void;
}) {
  const gen = state.pendingGeneration;
  if (!gen) return null;

  const diffEntries: DiffEntry[] = computeDiff(state.doc, gen.ops);
  const added = diffEntries.filter((d) => d.before === null);
  const changed = diffEntries.filter((d) => d.before !== null);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-silver uppercase tracking-wider">
          Diff Preview
        </h3>
        <span className="text-xs text-light-silver font-mono">
          {diffEntries.length} changes
        </span>
      </div>
      <div className="rounded-lg border border-dark-gray bg-near-black overflow-hidden">
        <div className="max-h-40 overflow-y-auto divide-y divide-dark-gray">
          {added.map((d, i) => (
            <div key={i} className="px-3 py-1.5 flex items-center gap-2">
              <span className="text-xs text-green font-mono">+</span>
              <span className="text-xs font-mono text-near-white flex-1">
                {d.path}/{d.field}
              </span>
              <span className="text-xs font-mono text-green">{d.after}</span>
            </div>
          ))}
          {changed.map((d, i) => (
            <div key={i} className="px-3 py-1.5 flex items-center gap-2">
              <span className="text-xs text-amber font-mono">~</span>
              <span className="text-xs font-mono text-near-white flex-1">
                {d.path}/{d.field}
              </span>
              <span className="text-xs font-mono text-red">{d.before}</span>
              <span className="text-xs text-silver">→</span>
              <span className="text-xs font-mono text-green">{d.after}</span>
            </div>
          ))}
          {diffEntries.length === 0 && (
            <div className="px-3 py-2 text-xs text-light-silver">
              No changes detected.
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={onAccept}
          className="flex-1 px-3 py-2 text-xs font-medium rounded bg-green/10 text-green border border-green/30 hover:bg-green/20 transition-colors duration-100"
        >
          ✓ Accept
        </button>
        <button
          onClick={onReject}
          className="flex-1 px-3 py-2 text-xs font-medium rounded bg-red/10 text-red border border-red/30 hover:bg-red/20 transition-colors duration-100"
        >
          ✗ Reject
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Generation Controls                                                */
/* ------------------------------------------------------------------ */

function GenerationControls({
  state,
  setGenerationParams,
}: {
  state: AppState;
  setGenerationParams: (p: Partial<AppState['generationParams']>) => void;
}) {
  const { generationParams } = state;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xs font-medium text-silver uppercase tracking-wider">
        Controls
      </h3>
      <div className="rounded-lg border border-dark-gray bg-near-black p-3 space-y-3">
        {/* Scope */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-xs text-light-silver font-mono">scope</label>
            <span className="text-xs text-blue font-mono">{generationParams.scope}</span>
          </div>
          <input
            type="range"
            min={1}
            max={50}
            value={generationParams.scope}
            onChange={(e) => setGenerationParams({ scope: Number(e.target.value) })}
            className="w-full h-1 bg-dark-gray rounded-lg appearance-none cursor-pointer accent-blue"
          />
        </div>
        {/* Length */}
        <div className="flex flex-col gap-1">
          <label className="text-xs text-light-silver font-mono">length</label>
          <div className="flex gap-1">
            {(['simple', 'moderate', 'complex'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setGenerationParams({ length: l })}
                className={`flex-1 px-2 py-1 text-xs font-mono rounded border transition-colors duration-100 ${
                  generationParams.length === l
                    ? 'border-blue text-blue bg-blue-bg'
                    : 'border-dark-gray text-silver hover:border-silver'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        {/* Mode */}
        <div className="flex flex-col gap-1">
          <label className="text-xs text-light-silver font-mono">mode</label>
          <div className="flex gap-1">
            {(['greenfield', 'brownfield'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setGenerationParams({ mode: m })}
                className={`flex-1 px-2 py-1 text-xs font-mono rounded border transition-colors duration-100 ${
                  generationParams.mode === m
                    ? 'border-blue text-blue bg-blue-bg'
                    : 'border-dark-gray text-silver hover:border-silver'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Chat Message                                                       */
/* ------------------------------------------------------------------ */

function ChatBubble({
  role,
  content,
  streaming,
}: {
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
}) {
  return (
    <div className={`flex ${role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-lg px-3 py-2 ${
          role === 'user'
            ? 'bg-blue/10 border border-blue/20'
            : 'bg-dark-gray/50 border border-dark-gray'
        }`}
      >
        {role === 'assistant' && content === '' && streaming ? (
          <div className="flex items-center gap-1 py-1">
            <div className="w-1.5 h-1.5 rounded-full bg-blue animate-bounce" />
            <div
              className="w-1.5 h-1.5 rounded-full bg-blue animate-bounce"
              style={{ animationDelay: '0.15s' }}
            />
            <div
              className="w-1.5 h-1.5 rounded-full bg-blue animate-bounce"
              style={{ animationDelay: '0.3s' }}
            />
          </div>
        ) : role === 'assistant' ? (
          <Markdown content={content} />
        ) : (
          <p className="text-xs text-near-white whitespace-pre-wrap">{content}</p>
        )}
        {streaming && content !== '' && (
          <span className="inline-block w-1.5 h-3 bg-blue animate-pulse ml-0.5" />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function GolemPage() {
  const {
    state,
    sendMessage,
    setGenerationParams,
    acceptGeneration,
    rejectGeneration,
    clearChat,
  } = useValoric();

  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (state?.chatMessages.length) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [state?.chatMessages.length]);

  if (!state)
    return (
      <div className="flex items-center justify-center h-full text-sm text-silver">
        Booting…
      </div>
    );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || state.isGenerating) return;
    sendMessage(input);
    setInput('');
  };

  return (
    <div className="h-full flex">
      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="px-6 py-3 border-b border-dark-gray flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded bg-blue/20 flex items-center justify-center">
              <span className="text-blue text-xs">◇</span>
            </div>
            <span className="text-sm font-semibold text-near-white">Golem</span>
            <span className="text-xs text-silver font-mono">ai assistant</span>
          </div>
          <button
            onClick={clearChat}
            className="text-xs text-silver hover:text-near-white font-mono transition-colors"
          >
            clear
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {state.chatMessages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <div className="w-12 h-12 rounded-xl bg-blue/10 border border-blue/20 flex items-center justify-center">
                <span className="text-blue text-xl">◇</span>
              </div>
              <p className="text-sm text-silver font-medium">
                Describe what you want to build
              </p>
              <p className="text-xs text-light-silver font-mono text-center max-w-xs">
                Try: "create 5 nodes", "grid 3x4", "arrange in a row"
              </p>
            </div>
          )}
          {state.chatMessages.map((msg) => (
            <ChatBubble
              key={msg.id}
              role={msg.role}
              content={msg.content}
              streaming={msg.streaming}
            />
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <form onSubmit={handleSubmit} className="px-6 py-3 border-t border-dark-gray">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                state.isGenerating ? 'Generating...' : 'Describe what to build...'
              }
              disabled={state.isGenerating}
              className="flex-1 bg-black border border-dark-gray rounded-lg px-3 py-2 text-sm text-near-white placeholder:text-light-silver/50 outline-none focus:border-blue transition-colors disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || state.isGenerating}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-blue text-black hover:bg-blue/90 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-100"
            >
              Send
            </button>
          </div>
        </form>
      </div>

      {/* Sidebar Controls */}
      <div className="w-64 shrink-0 border-l border-dark-gray overflow-y-auto p-4 space-y-4">
        <GenerationControls state={state} setGenerationParams={setGenerationParams} />
        <DiffPreview
          state={state}
          onAccept={acceptGeneration}
          onReject={rejectGeneration}
        />
      </div>
    </div>
  );
}
