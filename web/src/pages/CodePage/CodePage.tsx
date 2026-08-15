// Code — generate · preview · export.
// Generates real, usable code from the document state.
// Targets: Next.js pages, JS libraries, CSS libraries.

import { useState, useMemo } from 'react';
import { useValoric } from 'src/hooks/useValoric';
import { generateCode, CODE_TARGETS, generateFullProject } from 'src/core/codegen';
import { downloadSingleFile } from 'src/core/download';
import type { CodeTarget } from 'src/core/codegen';
import type { AppState } from 'src/core/types';

/* ------------------------------------------------------------------ */
/*  Code Viewer                                                        */
/* ------------------------------------------------------------------ */

function CodeViewer({ code, language, filename }: { code: string; language: string; filename: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const mime = language === 'typescript' ? 'text/typescript' : language === 'css' ? 'text/css' : 'text/javascript';
    downloadSingleFile(code, filename, mime);
  };

  // Simple syntax highlighting
  const highlight = (src: string, lang: string): string => {
    let html = src.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    if (lang === 'typescript' || lang === 'javascript') {
      html = html.replace(/(['"`])(.*?)\1/g, '<span class="text-green">$1$2$1</span>');
      html = html.replace(/\b(import|export|from|const|let|var|function|return|if|else|switch|case|default|type|interface|extends|new|this|default|class|implements)\b/g, '<span class="text-accent">$1</span>');
      html = html.replace(/(\/\/.*$)/gm, '<span class="text-text-faint italic">$1</span>');
      html = html.replace(/\b(\d+)\b/g, '<span class="text-amber">$1</span>');
    } else if (lang === 'css') {
      html = html.replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="text-text-faint italic">$1</span>');
      html = html.replace(/^(\s*)([\w-]+)(\s*:)/gm, '$1<span class="text-accent">$2</span>$3');
      html = html.replace(/:\s*([^;]+);/g, ': <span class="text-green">$1</span>;');
    }
    return html;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-text-faint">{language}</span>
          <span className="text-sm font-medium text-text">{filename}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleCopy} className="btn-ghost text-caption">
            {copied ? '✓ Copied' : 'Copy'}
          </button>
          <button onClick={handleDownload} className="btn-primary text-caption">
            Download
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <pre className="p-4 text-[11px] font-mono text-text-dim leading-relaxed whitespace-pre overflow-x-auto">
          <code dangerouslySetInnerHTML={{ __html: highlight(code, language) }} />
        </pre>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Full Project                                                       */
/* ------------------------------------------------------------------ */

function FullProject({ state }: { state: AppState }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownloadProject = async () => {
    if (!state || Object.keys(state.doc).length === 0) return;
    setDownloading(true);
    try {
      const { downloadProjectZip } = await import('src/core/download');
      const files = generateFullProject(state.doc, 'valoric-project');
      await downloadProjectZip(files, 'valoric-project');
    } finally {
      setDownloading(false);
    }
  };

  const nodeCount = state ? Object.keys(state.doc).length : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-silver uppercase tracking-wider">Full Project</h3>
        <span className="text-xs text-light-silver font-mono">{nodeCount} nodes</span>
      </div>
      <div className="rounded-panel border border-border bg-surface p-4">
        <p className="text-sm text-text-dim mb-3">
          Download a complete, runnable Next.js project generated from your document.
        </p>
        <ul className="text-xs text-text-faint space-y-1 mb-4">
          <li>• package.json with all dependencies</li>
          <li>• pages/index.tsx with your layout</li>
          <li>• styles/globals.css with design tokens</li>
          <li>• tsconfig.json + next.config.mjs</li>
        </ul>
        <button
          onClick={handleDownloadProject}
          disabled={nodeCount === 0 || downloading}
          className="btn-primary w-full text-label"
        >
          {downloading ? 'Generating...' : 'Download .zip'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function CodePage() {
  const { state } = useValoric();
  const [target, setTarget] = useState<CodeTarget>('nextjs');

  const output = useMemo(() => {
    if (!state || Object.keys(state.doc).length === 0) return null;
    return generateCode(state.doc, target);
  }, [state, target]);

  if (!state) return <div className="flex items-center justify-center h-full text-sm text-silver">Booting…</div>;

  const nodeCount = Object.keys(state.doc).length;

  return (
    <div className="h-full flex">
      {/* Code output */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Target selector */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <div>
            <div className="caption mb-1">CODE · GENERATE · EXPORT</div>
            <h1 className="text-title font-bold text-text">Generate code</h1>
          </div>
          <div className="flex items-center gap-1">
            {CODE_TARGETS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTarget(t.id)}
                className={`px-3 py-1.5 text-xs font-mono rounded-control border transition-colors ${
                  target === t.id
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

        {/* Code viewer or empty state */}
        <div className="flex-1 overflow-hidden">
          {output && nodeCount > 0 ? (
            <CodeViewer code={output.code} language={output.language} filename={output.filename} />
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="text-3xl mb-3 text-text-faint">⿻</div>
                <p className="text-sm text-text-dim mb-1">No code to generate</p>
                <p className="text-xs text-text-faint max-w-[240px]">
                  Place nodes in Studio or generate them with Golem to create code from your document.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sidebar */}
      <div className="w-64 shrink-0 border-l border-border overflow-y-auto p-4">
        <FullProject state={state} />
      </div>
    </div>
  );
}
