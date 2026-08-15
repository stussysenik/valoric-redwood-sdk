// The feedback loop — intent → kernel effect → (success | refusal) → notify.
// One render function of one immutable state. UI = f(state).

import { Kernel } from './kernel.ts';
import { generateOps, getStreamingResponse, importFromCode } from './generation.ts';
import type { AppState, ChatMessage, Op, State, GenerationParams } from './types.ts';

export interface FieldBounds {
  readonly min: number;
  readonly max: number;
}

export const FIELD_BOUNDS: Readonly<Record<string, FieldBounds>> = {
  x: { min: -10000, max: 10000 },
  y: { min: -10000, max: 10000 },
  w: { min: 1, max: 10000 },
  h: { min: 1, max: 10000 },
  at: { min: 0, max: 100000 },
  duration: { min: 1, max: 100000 },
  curve: { min: 0, max: 3 },
  start: { min: -100000, max: 100000 },
  end: { min: -100000, max: 100000 },
};

const BOUNDED_FIELDS = Object.keys(FIELD_BOUNDS);

const emptyDoc = (): State => ({});

const defaultParams: GenerationParams = {
  scope: 5,
  length: 'moderate',
  mode: 'greenfield',
};

const initial = (status: AppState["status"], bootError: string | null = null): AppState => ({
  status,
  bootError,
  doc: emptyDoc(),
  canUndo: false,
  canRedo: false,
  branch: [],
  head: null,
  error: null,
  selected: null,
  fieldValue: "",
  chatMessages: [],
  generationParams: defaultParams,
  pendingGeneration: null,
  isGenerating: false,
});

type Listener = (state: AppState) => void;

let msgCounter = 0;
function msgId(): string {
  msgCounter++;
  return Math.random().toString(36).slice(2, 8) + msgCounter.toString(36);
}

function isStructured(doc: State, path: string): boolean {
  for (const other of Object.keys(doc)) {
    if (other.startsWith(`${path}/`)) return true;
  }
  return false;
}

function buildFieldOp(
  doc: State,
  path: string,
  field: string,
  value: number,
): { op: Op } | { refusal: string } {
  const live = doc[path]?.[field] ?? null;
  if (live === value) return { refusal: "no-change" };
  const op: Op = {
    id: "",
    name: "edit:field",
    fwd: { [path]: { [field]: value } },
    inv: { [path]: { [field]: live } },
    from: 0,
    to: 0,
  };
  return { op };
}

export class Store {
  private state: AppState = initial("booting");
  private readonly listeners = new Set<Listener>();
  private readonly kernel: Kernel;

  constructor(kernel: Kernel) {
    this.kernel = kernel;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  getState(): AppState {
    return this.state;
  }

  boot(): void {
    try {
      const doc = JSON.parse(this.kernel.state()) as State;
      const branch = JSON.parse(this.kernel.branch()) as AppState["branch"];
      this.setState({
        status: "ready",
        bootError: null,
        doc,
        selected: null,
        fieldValue: "",
        canUndo: this.kernel.canUndo(),
        canRedo: this.kernel.canRedo(),
        branch,
        head: this.headOf(branch),
        error: null,
        chatMessages: [],
        generationParams: defaultParams,
        pendingGeneration: null,
        isGenerating: false,
      });
    } catch (err) {
      this.setState(initial("error", err instanceof Error ? err.message : String(err)));
    }
  }

  selectField(path: string, field: string): void {
    const doc = this.state.doc;
    if (isStructured(doc, path)) {
      return this.setState({
        ...this.state,
        error: `${path}: structured node — not editable`,
        selected: null,
      });
    }
    const live = doc[path]?.[field];
    this.setState({
      ...this.state,
      selected: { path, field },
      fieldValue: live === undefined ? "" : String(live),
      error: null,
    });
  }

  setField(path: string, field: string, raw: string): void {
    const doc = this.state.doc;
    if (isStructured(doc, path)) {
      return this.setState({
        ...this.state,
        error: `${path}: structured node — not editable`,
      });
    }
    const bounds = FIELD_BOUNDS[field];
    if (!bounds) {
      return this.setState({
        ...this.state,
        error: `field "${field}" is not editable`,
      });
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      return this.setState({
        ...this.state,
        error: `"${raw}" is not an integer`,
      });
    }
    const rounded = Math.round(value);
    if (rounded < bounds.min || rounded > bounds.max) {
      return this.setState({
        ...this.state,
        error: `${field} ${rounded} out of [${bounds.min}, ${bounds.max}]`,
      });
    }
    const built = buildFieldOp(doc, path, field, rounded);
    if ("refusal" in built) {
      return this.setState({ ...this.state, error: null });
    }
    try {
      this.kernel.commit("edit:field", JSON.stringify(built.op));
      this.pushKernelState();
    } catch (err) {
      this.setState({
        ...this.state,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  undo(): void {
    try {
      this.kernel.undo();
      this.pushKernelState();
    } catch (err) {
      this.setState({
        ...this.state,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  redo(): void {
    try {
      this.kernel.redo();
      this.pushKernelState();
    } catch (err) {
      this.setState({
        ...this.state,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  jump(versionId: string): void {
    const doc = JSON.parse(this.kernel.stateAt(versionId)) as State;
    this.setState({ ...this.state, doc, head: versionId, error: null });
  }

  clearError(): void {
    if (this.state.error) this.setState({ ...this.state, error: null });
  }

  setFieldValue(v: string): void {
    this.setState({ ...this.state, fieldValue: v });
  }

  // ── Chat & Generation ─────────────────────────────────────────

  setGenerationParams(p: Partial<GenerationParams>): void {
    this.setState({
      ...this.state,
      generationParams: { ...this.state.generationParams, ...p },
    });
  }

  sendMessage(content: string): void {
    if (!content.trim() || this.state.isGenerating) return;

    const userMsg: ChatMessage = {
      id: msgId(),
      role: "user",
      content: content.trim(),
    };

    // Ops are generated locally — this powers the diff preview and works
    // fully offline. The assistant *prose* is what the relay enriches.
    const generation = generateOps(
      content.trim(),
      this.state.generationParams,
      this.state.doc,
    );

    const assistantId = msgId();
    const streamingMsg: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      streaming: true,
      generationId: generation.id,
    };

    this.setState({
      ...this.state,
      chatMessages: [...this.state.chatMessages, userMsg, streamingMsg],
      pendingGeneration: generation,
      isGenerating: true,
    });

    const setState = this.setState.bind(this);
    const appendText = (chunk: string) => {
      const msgs = this.state.chatMessages.map(m =>
        m.id === assistantId ? { ...m, content: m.content + chunk } : m
      );
      setState({ ...this.state, chatMessages: msgs });
    };
    const finalize = () => {
      const msgs = this.state.chatMessages.map(m =>
        m.id === assistantId ? { ...m, streaming: false } : m
      );
      setState({ ...this.state, chatMessages: msgs, isGenerating: false });
    };

    // Try the golem relay for real LLM prose (SSE stream). If it refuses
    // (e.g. GOLEM_KEY unset) or errors, fall back to the local simulator so
    // the chat always works — offline-first, consultancy when configured.
    streamGolemProse(
      [...this.state.chatMessages, userMsg].map(m => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
      appendText,
    )
      .then(finalize)
      .catch(() => playSimulator(generation, appendText, finalize));
  }

  // ── Golem relay prose stream ─────────────────────────────────────
  //
  // The relay (/v0/golem) is the real LLM seam — ref2 (valoric-typescript)
  // uses exactly this shape. The daemon holds the provider key, so no secret
  // ever reaches the browser. We ask for SSE and fold each delta into the
  // streaming message. Any failure (no key, net, malformed) is the caller's
  // signal to fall back to the local simulator — the chat always works.

  acceptGeneration(): void {
    if (!this.state.pendingGeneration) return;
    try {
      for (const op of this.state.pendingGeneration.ops) {
        this.kernel.commit("golem:generate", JSON.stringify(op));
      }
      this.pushKernelState();
      this.setState({ ...this.state, pendingGeneration: null });
    } catch (err) {
      this.setState({
        ...this.state,
        error: err instanceof Error ? err.message : String(err),
        pendingGeneration: null,
      });
    }
  }

  rejectGeneration(): void {
    this.setState({ ...this.state, pendingGeneration: null });
  }

  // ── Direct Op Commit ──────────────────────────────────────────
  // For brownfield import: commit a batch of parsed ops to the kernel.

  commitOps(ops: ReadonlyArray<Op>, name: string = "import:code"): void {
    if (ops.length === 0) return;
    try {
      for (const op of ops) {
        this.kernel.commit(name, JSON.stringify(op));
      }
      this.pushKernelState();
    } catch (err) {
      this.setState({
        ...this.state,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  clearChat(): void {
    this.setState({
      ...this.state,
      chatMessages: [],
      pendingGeneration: null,
      isGenerating: false,
    });
  }

  // ── Brownfield Import ─────────────────────────────────────────
  // Parse existing code into ops and commit them. This is the brownfield
  // path — import real code, see it in the document model, modify it,
  // generate from it. Same kernel as greenfield: the handoff is killed
  // because both paths produce the same kind of document.

  importCode(code: string): { imported: number; refused: string | null } {
    try {
      const result = importFromCode(code);
      if (result.ops.length > 0) {
        this.commitOps(result.ops, 'import:code');
      }
      return { imported: result.ops.length, refused: null };
    } catch (err) {
      return { imported: 0, refused: err instanceof Error ? err.message : String(err) };
    }
  }

  // ── Brownfield Import / Export ─────────────────────────────────
  // Import merges a JSON document into the current state as a single
  // undoable op. Export serializes the current document to JSON.
  // This is the "brownfield" path — kill the handoff by letting any
  // existing document flow into the same kernel as greenfield generation.

  importDocument(json: string): { imported: number; refused: string | null } {
    let parsed: State;
    try {
      parsed = JSON.parse(json) as State;
    } catch {
      return { imported: 0, refused: 'invalid JSON' };
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { imported: 0, refused: 'expected an object' };
    }

    const doc = this.state.doc;
    const fwd: Record<string, Record<string, number | null>> = {};
    const inv: Record<string, Record<string, number | null>> = {};
    let changeCount = 0;

    for (const [path, fields] of Object.entries(parsed)) {
      if (typeof fields !== 'object' || fields === null) continue;
      fwd[path] = {};
      inv[path] = {};
      for (const [field, value] of Object.entries(fields)) {
        if (typeof value !== 'number') continue;
        fwd[path]![field] = value;
        inv[path]![field] = doc[path]?.[field] ?? null;
        changeCount++;
      }
    }

    if (changeCount === 0) {
      return { imported: 0, refused: 'no valid nodes found' };
    }

    const op: Op = {
      id: `import-${Date.now()}`,
name: 'import:document',
      fwd,
      inv,
      from: 0,
      to: 0,
    };

    try {
      this.kernel.commit('import:document', JSON.stringify(op));
      this.pushKernelState();
      return { imported: changeCount, refused: null };
    } catch (err) {
      return { imported: 0, refused: err instanceof Error ? err.message : String(err) };
    }
  }

  exportDocument(): string {
    return this.kernel.state();
  }

  private pushKernelState(): void {
    this.setState({
      ...this.statusFields(),
      error: null,
    });
  }

  private statusFields(): AppState {
    return {
      status: "ready",
      bootError: null,
      doc: JSON.parse(this.kernel.state()) as State,
      canUndo: this.kernel.canUndo(),
      canRedo: this.kernel.canRedo(),
      branch: JSON.parse(this.kernel.branch()) as AppState["branch"],
      head: this.headOf(JSON.parse(this.kernel.branch()) as AppState["branch"]),
      error: null,
      selected: this.state.selected,
      fieldValue: this.state.fieldValue,
      chatMessages: this.state.chatMessages,
      generationParams: this.state.generationParams,
      pendingGeneration: this.state.pendingGeneration,
      isGenerating: this.state.isGenerating,
    };
  }

  private headOf(
    branch: ReadonlyArray<readonly [string, string, string]>,
  ): string | null {
    return branch.length ? branch[branch.length - 1]![0] : null;
  }

  private setState(next: AppState): void {
    this.state = next;
    for (const fn of this.listeners) fn(next);
  }
}

// ── Golem relay prose stream ─────────────────────────────────────
//
// The relay (/v0/golem) is the real LLM seam — ref2 (valoric-typescript)
// uses exactly this shape. The daemon holds the provider key, so no secret
// ever reaches the browser. We ask for SSE and fold each delta into the
// streaming message. Any failure (no key, net, malformed) is the caller's
// signal to fall back to the local simulator — the chat always works.

const GOLEM_RELAY = "http://127.0.0.1:4640/v0/golem";

function streamGolemProse(
  messages: ReadonlyArray<{ role: string; content: string }>,
  onDelta: (chunk: string) => void,
): Promise<void> {
  return fetch(GOLEM_RELAY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4", messages, stream: true }),
  }).then((res) => {
    if (!res.ok || !res.body) {
      throw new Error(`golem relay HTTP ${res.status}`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    const pump = (): Promise<void> =>
      reader.read().then(({ done, value }) => {
        if (done) return;
        buf += decoder.decode(value, { stream: true });
        // OpenAI-style SSE: "data: {...}\n\n" chunks, terminated by "data: [DONE]".
        let splitIdx: number;
        while ((splitIdx = buf.indexOf("\n\n")) !== -1) {
          const raw = buf.slice(0, splitIdx).trim();
          buf = buf.slice(splitIdx + 2);
          if (!raw.startsWith("data:")) continue;
          const data = raw.slice(5).trim();
          if (data === "[DONE]") return;
          try {
            const json = JSON.parse(data);
            const delta = json.choices?.[0]?.delta?.content;
            if (delta) onDelta(delta);
          } catch {
            // skip malformed frame
          }
        }
        return pump();
      });
    return pump();
  });
}

function playSimulator(
  generation: ReturnType<typeof generateOps>,
  onDelta: (chunk: string) => void,
  done: () => void,
): Promise<void> {
  const fullText = getStreamingResponse(generation);
  return new Promise((resolve) => {
    let i = 0;
    const tick = () => {
      if (i >= fullText.length) {
        done();
        resolve();
        return;
      }
      // Emit a small chunk every 24ms to mimic streaming without word-splitting.
      const chunk = fullText.slice(i, i + 3);
      i += chunk.length;
      onDelta(chunk);
      setTimeout(tick, 24);
    };
    tick();
  });
}
