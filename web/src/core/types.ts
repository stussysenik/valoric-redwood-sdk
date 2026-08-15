// Canonical document types — the same vocabulary the Rust kernel speaks.
// One spelling, every projection.

export type Writer = "human" | "golem" | "import";

export type Kind = "set" | "remove" | "mark_open" | "mark_close";

export interface Payload {
  readonly path: string;
  readonly fields: Readonly<Record<string, number | null>>;
}

export interface Event {
  readonly seq: number;
  readonly t: number;
  readonly w: Writer;
  readonly kind: Kind;
  readonly payload: Payload;
}

export interface Op {
  id: string;
  name: string;
  fwd: Readonly<Record<string, Readonly<Record<string, number | null>>>>;
  inv: Readonly<Record<string, Readonly<Record<string, number | null>>>>;
  from: number;
  to: number;
}

// The folded document: path -> field -> integer. Floats unrepresentable.
export type State = Readonly<Record<string, Readonly<Record<string, number>>>>;

export interface Refusal {
  readonly rule: string;
  readonly path: string;
}

export class RefusalError extends Error {
  readonly refusal: Refusal;
  constructor(refusal: Refusal) {
    super(`${refusal.path}: ${refusal.rule}`);
    this.refusal = refusal;
    this.name = "RefusalError";
  }
}

export type Status = "booting" | "ready" | "error";

// ── Project ───────────────────────────────────────────────────────

export interface Project {
  readonly id: string;
  readonly name: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}

// ── Chat & Generation ──────────────────────────────────────────────

export interface ChatMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly content: string;
  readonly streaming?: boolean;
  readonly generationId?: string;
}

export type GenerationMode = "greenfield" | "brownfield";
export type GenerationLength = "simple" | "moderate" | "complex";

export interface GenerationParams {
  readonly scope: number;       // 1-1000 — how many nodes/ops
  readonly length: GenerationLength;
  readonly mode: GenerationMode;
}

export interface GenerationResult {
  readonly id: string;
  readonly ops: ReadonlyArray<Op>;
  readonly summary: string;
  readonly affectedPaths: ReadonlyArray<string>;
}

export interface DiffEntry {
  readonly path: string;
  readonly field: string;
  readonly before: number | null;
  readonly after: number | null;
}

// ── Expanded App State ──────────────────────────────────────────────

export interface AppState {
  readonly status: Status;
  readonly bootError: string | null;
  readonly doc: State;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly branch: ReadonlyArray<readonly [string, string, string]>;
  readonly head: string | null;
  readonly error: string | null;
  readonly selected: { readonly path: string; readonly field: string } | null;
  readonly fieldValue: string;
  // Chat & generation
  readonly chatMessages: ReadonlyArray<ChatMessage>;
  readonly generationParams: GenerationParams;
  readonly pendingGeneration: GenerationResult | null;
  readonly isGenerating: boolean;
}
