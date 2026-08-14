// Pure TypeScript kernel — same contract as the WASM kernel.
// Implements: commit, undo, redo, state, branch, state_at.
// Linear version history with fold-based state reconstruction.

import type { Op, State } from './types';

class KernelRefusal extends Error {
  readonly refusal: { rule: string; path: string };
  constructor(refusal: { rule: string; path: string }) {
    super(`${refusal.path}: ${refusal.rule}`);
    this.refusal = refusal;
    this.name = "KernelRefusal";
  }
}

interface CommittedOp {
  id: string;
  name: string;
  op: Op;
}

function applyFwd(
  state: Record<string, Record<string, number>>,
  fwd: Readonly<Record<string, Readonly<Record<string, number | null>>>>,
): Record<string, Record<string, number>> {
  const newState: Record<string, Record<string, number>> = {};
  // Deep copy existing state
  for (const [p, fields] of Object.entries(state)) {
    newState[p] = { ...fields };
  }
  for (const [path, fields] of Object.entries(fwd)) {
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) {
        if (newState[path]) {
          delete newState[path][field];
          if (Object.keys(newState[path]).length === 0) {
            delete newState[path];
          }
        }
      } else {
        if (!newState[path]) newState[path] = {};
        newState[path][field] = value;
      }
    }
  }
  return newState;
}

let counter = 0;
function generateId(): string {
  counter++;
  return Math.random().toString(36).slice(2, 10) + counter.toString(36);
}

export class Kernel {
  private ops: CommittedOp[] = [];
  private head: number = -1;
  private versionIds: string[] = [];

  // Commit an op. Truncates any redo history after current head.
  commit(name: string, opJson: string): void {
    const op = JSON.parse(opJson) as Op;
    // Truncate redo history
    if (this.head < this.ops.length - 1) {
      this.ops = this.ops.slice(0, this.head + 1);
      this.versionIds = this.versionIds.slice(0, this.head + 1);
    }
    const id = generateId();
    this.ops.push({ id, name, op });
    this.versionIds.push(id);
    this.head = this.ops.length -  1;
  }

  // Undo the last op. Returns the undone op JSON, or null.
  undo(): string | null {
    if (this.head < 0) return null;
    const committed = this.ops[this.head];
    this.head--;
    return JSON.stringify(committed.op);
  }

  // Redo the next op. Returns the redone op JSON, or null.
  redo(): string | null {
    if (this.head >= this.ops.length - 1) return null;
    this.head++;
    const committed = this.ops[this.head];
    return JSON.stringify(committed.op);
  }

  // Current folded state as JSON.
  state(): string {
    let state: Record<string, Record<string, number>> = {};
    for (let i = 0; i <= this.head; i++) {
      state = applyFwd(state, this.ops[i].op.fwd);
    }
    return JSON.stringify(state);
  }

  canUndo(): boolean {
    return this.head >= 0;
  }

  canRedo(): boolean {
    return this.head < this.ops.length - 1;
  }

  // Branch oldest-first: [versionId, commitLabel, opName].
  branch(): string {
    const result: Array<[string, string, string]> = [];
    for (let i = 0; i < this.ops.length; i++) {
      const op = this.ops[i];
      result.push([op.id, op.name, op.name]);
    }
    return JSON.stringify(result);
  }

  // Folded state at a specific version.
  stateAt(headId: string): string {
    const idx = this.versionIds.indexOf(headId);
    if (idx < 0) return "{}";
    let state: Record<string, Record<string, number>> = {};
    for (let i = 0; i <= idx; i++) {
      state = applyFwd(state, this.ops[i].op.fwd);
    }
    return JSON.stringify(state);
  }
}
