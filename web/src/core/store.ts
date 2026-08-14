// The feedback loop — intent → kernel effect → (success | refusal) → notify.
// One render function of one immutable state. UI = f(state).

import { Kernel } from './kernel';
import { generateOps, getStreamingResponse } from './generation';
import type { AppState, ChatMessage, Op, State, GenerationParams } from './types';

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

  constructor(private readonly kernel: Kernel) {}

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

    // Generate ops from prompt
    const generation = generateOps(
      content.trim(),
      this.state.generationParams,
      this.state.doc,
    );

    // Add user message and mark generating
    this.setState({
      ...this.state,
      chatMessages: [...this.state.chatMessages, userMsg],
      pendingGeneration: generation,
      isGenerating: true,
    });

    // Simulate streaming assistant response
    const fullText = getStreamingResponse(generation);
    const words = fullText.split(' ');
    let currentText = '';
    let wordIdx = 0;

    const assistantId = msgId();

    // Add empty streaming message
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
      isGenerating: true,
    });

    const interval = setInterval(() => {
      if (wordIdx >= words.length) {
        clearInterval(interval);
        // Finalize message
        const finalMsgs = this.state.chatMessages.map(m =>
          m.id === assistantId ? { ...m, streaming: false } : m
        );
        this.setState({
          ...this.state,
          chatMessages: finalMsgs,
          isGenerating: false,
        });
        return;
      }
      currentText += (wordIdx > 0 ? ' ' : '') + words[wordIdx];
      wordIdx++;
      const updatedMsgs = this.state.chatMessages.map(m =>
        m.id === assistantId ? { ...m, content: currentText } : m
      );
      this.setState({ ...this.state, chatMessages: updatedMsgs });
    }, 30);
  }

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

  clearChat(): void {
    this.setState({
      ...this.state,
      chatMessages: [],
      pendingGeneration: null,
      isGenerating: false,
    });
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
