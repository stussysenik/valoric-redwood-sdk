// Golem — generate · scope · diff.
// AI chat panel with streaming responses, generation controls,
// and brownfield diff preview with accept/reject.

import { useState, useRef, useEffect, useCallback } from 'react';
import { useValoric } from 'src/hooks/useValoric';
import { useProjects } from 'src/context/ProjectContext';
import { Markdown } from 'src/components/golem/Markdown';
import type { AppState, DiffEntry } from 'src/core/types';
import { computeDiff, importFromCode } from 'src/core/generation';
import { generateFullProject } from 'src/core/codegen';
import { downloadProjectZip } from 'src/core/download';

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
            max={1000}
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
    commitOps,
  } = useValoric();
  const { activeProject } = useProjects();

  const [input, setInput] = useState('');
  const [importCode, setImportCode] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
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

  const handleImport = useCallback(() => {
    if (!importCode.trim()) return;
    const result = importFromCode(importCode);
    if (result.ops.length > 0) {
      commitOps(result.ops);
      const d = result.detected;
      setImportStatus(
        `Imported: ${d.imports} imports, ${d.components} components, ${d.functions} functions, ${d.classes} classes, ${d.jsxElements} elements`,
      );
      setImportCode('');
    } else {
      setImportStatus('No structure detected in code');
    }
    setTimeout(() => setImportStatus(null), 4000);
  }, [importCode, commitOps]);

  const handleDownload = useCallback(async () => {
    if (!state || Object.keys(state.doc).length === 0) return;
    setIsDownloading(true);
    try {
      const name = activeProject?.name || 'valoric-project';
      const files = generateFullProject(state.doc, name);
      await downloadProjectZip(files, name);
    } finally {
      setIsDownloading(false);
    }
  }, [state, activeProject]);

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
            <span className="text-xs text-silver font-mono">describe → structure → share</span>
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
            <div className="flex flex-col items-center justify-center h-full gap-4 px-4">
              <div className="w-14 h-14 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center shadow-[0_0_18px_color-mix(in_oklch,var(--color-accent)_20%,transparent)]">
                <span className="text-accent text-2xl">◇</span>
              </div>
              <div className="text-center">
                <p className="text-sm text-text font-medium mb-1">
                  What are you building?
                </p>
                <p className="text-xs text-text-dim max-w-[240px]">
                  Describe your project and Valoric will generate a structured document you can explore and share.
                </p>
              </div>
              <div className="flex flex-col gap-1.5 mt-2">
                <span className="text-[10px] font-mono text-text-faint uppercase tracking-wider">Try saying</span>
                <div className="flex flex-wrap gap-1.5 justify-center">
                  {['"create 5 nodes"', '"grid 3x4"', '"arrange in a row"', '"build a todo app"'].map((ex) => (
                    <span key={ex} className="text-[10px] font-mono bg-surface-2 text-text-dim border border-border rounded-control px-2 py-1">
                      {ex}
                    </span>
                  ))}
                </div>
              </div>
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
        {/* Brownfield Import */}
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-silver uppercase tracking-wider">
            Import Code
          </h3>
          <textarea
            value={importCode}
            onChange={(e) => setImportCode(e.target.value)}
            placeholder="Paste existing code..."
            className="w-full bg-black border border-dark-gray rounded-lg px-3 py-2 text-xs text-near-white placeholder:text-text-faint outline-none focus:border-blue transition-colors resize-none"
            rows={3}
          />
          <button
            onClick={handleImport}
            disabled={!importCode.trim()}
            className="px-3 py-1.5 text-xs font-medium rounded bg-accent/10 text-accent border border-accent/30 hover:bg-accent/20 transition-colors disabled:opacity-30"
          >
            Import
          </button>
          {importStatus && (
            <span className="caption text-text-dim">{importStatus}</span>
          )}
        </div>

        <GenerationControls state={state} setGenerationParams={setGenerationParams} />
        <DiffPreview
          state={state}
          onAccept={acceptGeneration}
          onReject={rejectGeneration}
        />

        {/* Project Download */}
        <div className="flex flex-col gap-2 pt-2 border-t border-dark-gray">
          <h3 className="text-xs font-medium text-silver uppercase tracking-wider">
            Export
          </h3>
          <button
            onClick={handleDownload}
            disabled={isDownloading || Object.keys(state.doc).length === 0}
            className="px-3 py-2 text-xs font-medium rounded bg-green/10 text-green border border-green/30 hover:bg-green/20 transition-colors disabled:opacity-30"
          >
            {isDownloading ? 'Zipping...' : 'Download Project (.zip)'}
          </button>
          <span className="caption text-text-dim">
            {Object.keys(state.doc).length} nodes · full Next.js project
          </span>
        </div>
      </div>
    </div>
  );
}
