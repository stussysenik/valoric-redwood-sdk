// Kernel property tests — proof over tests.
// The kernel's claims: replay(shuffle(events)) == replay(events),
// undo/commit inverse, stateAt == fold(first N ops).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Kernel } from '../web/src/core/kernel.ts';

// ── Helpers ───────────────────────────────────────────────────────

/** Build a simple op: set path.field = value. */
function op(path: string, field: string, value: number) {
  return JSON.stringify({
    id: `${path}:${field}:${value}`,
    name: 'edit:field',
    fwd: { [path]: { [field]: value } },
    inv: { [path]: { [field]: null } },
    from: 0,
    to: 0,
  });
}

/** Build a remove op: set path.field = null. */
function removeOp(path: string, fields: string[]) {
  const fwd: Record<string, Record<string, null>> = { [path]: {} };
  const inv: Record<string, Record<string, number | null>> = { [path]: {} };
  for (const f of fields) {
    fwd[path][f] = null;
    inv[path][f] = 42; // pretend previous value
  }
  return JSON.stringify({
    id: `remove:${path}`,
    name: 'remove:node',
    fwd,
    inv,
    from: 0,
    to: 0,
  });
}

/** Naive fold — the "inefficient specification" (Lean model §4). */
function naiveFold(opsJson: string[]): Record<string, Record<string, number>> {
  let state: Record<string, Record<string, number>> = {};
  for (const opStr of opsJson) {
    const op = JSON.parse(opStr);
    for (const [path, fields] of Object.entries(op.fwd)) {
      for (const [field, value] of Object.entries(fields as Record<string, number | null>)) {
        if (value === null) {
          if (state[path]) {
            delete state[path][field];
            if (Object.keys(state[path]).length === 0) delete state[path];
          }
        } else {
          if (!state[path]) state[path] = {};
          state[path][field] = value;
        }
      }
    }
    // Deep copy to avoid mutation
    state = JSON.parse(JSON.stringify(state));
  }
  return state;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Tests ─────────────────────────────────────────────────────────

test('kernel: commit and state match naive fold', () => {
  const k = new Kernel();
  const ops = [
    op('a', 'x', 10),
    op('a', 'y', 20),
    op('b', 'w', 100),
  ];
  for (const o of ops) k.commit('test', o);
  assert.deepEqual(JSON.parse(k.state()), naiveFold(ops));
});

test('kernel: undo returns to previous state', () => {
  const k = new Kernel();
  k.commit('first', op('a', 'x', 10));
  const afterFirst = k.state();
  k.commit('second', op('b', 'y', 20));
  k.undo();
  assert.equal(k.state(), afterFirst);
});

test('kernel: undo at head is null (no-op)', () => {
  const k = new Kernel();
  assert.equal(k.undo(), null);
});

test('kernel: redo replays undone op', () => {
  const k = new Kernel();
  k.commit('first', op('a', 'x', 10));
  k.commit('second', op('b', 'y', 20));
  const committed = k.state();
  k.undo();
  assert.notEqual(k.state(), committed);
  k.redo();
  assert.equal(k.state(), committed);
});

test('kernel: redo at tail is null (no-op)', () => {
  const k = new Kernel();
  k.commit('first', op('a', 'x', 10));
  assert.equal(k.redo(), null);
});

test('kernel: undo then new commit truncates redo history', () => {
  const k = new Kernel();
  k.commit('first', op('a', 'x', 10));
  k.commit('second', op('b', 'y', 20));
  k.undo(); // back to after first
  k.commit('third', op('c', 'z', 30)); // new branch
  assert.equal(k.redo(), null); // no redo available
  const state = JSON.parse(k.state());
  assert.equal(state.c?.z, 30);
  assert.equal(state.b, undefined); // second was truncated
});

test('kernel: stateAt matches fold of first N ops', () => {
  const k = new Kernel();
  const ops = [
    op('a', 'x', 10),
    op('a', 'y', 20),
    op('b', 'w', 100),
    op('c', 'h', 50),
  ];
  for (const o of ops) k.commit('test', o);

  const branch = JSON.parse(k.branch()) as Array<[string, string, string]>;
  for (let n = 0; n < ops.length; n++) {
    const [headId] = branch[n];
    const stateAt = JSON.parse(k.stateAt(headId));
    assert.deepEqual(stateAt, naiveFold(ops.slice(0, n + 1)),
      `stateAt at index ${n} mismatch`);
  }
});

test('kernel: branch returns all versions oldest-first', () => {
  const k = new Kernel();
  const ops = [op('a', 'x', 10), op('b', 'y', 20), op('c', 'z', 30)];
  for (const o of ops) k.commit('test', o);

  const branch = JSON.parse(k.branch()) as Array<[string, string, string]>;
  assert.equal(branch.length, 3);
  // Each entry: [id, label, opName]
  assert.deepEqual(branch.map(([, label]) => label), ['test', 'test', 'test']);
});

test('kernel: remove op deletes fields', () => {
  const k = new Kernel();
  k.commit('create', op('node/0', 'x', 10));
  k.commit('create2', op('node/0', 'y', 20));
  k.commit('remove', removeOp('node/0', ['x', 'y']));
  const state = JSON.parse(k.state());
  assert.deepEqual(state, {});
});

test('kernel: 1000 ops — state() is O(1) via cached stack', () => {
  const k = new Kernel();
  const ops = [];
  for (let i = 0; i < 1000; i++) {
    const o = op(`node/${i}`, 'x', i * 10);
    ops.push(o);
    k.commit('bulk', o);
  }

  // Measure cached state() time
  const t1 = Date.now();
  const cachedResult = k.state();
  const cachedTime = Date.now() - t1;

  // Measure naive fold time
  const t2 = Date.now();
  const naiveResult = JSON.stringify(naiveFold(ops));
  const naiveTime = Date.now() - t2;

  // Both should produce the same result
  assert.equal(cachedResult, naiveResult);
  const state = JSON.parse(cachedResult);
  assert.equal(Object.keys(state).length, 1000);
  assert.equal(state['node/999']?.x, 9990);
  // Cached state() should be dramatically faster than naive replay
  assert.ok(cachedTime < naiveTime,
    `cached state() (${cachedTime}ms) should be faster than naive fold (${naiveTime}ms)`);
});

test('kernel: persistence survives reconstruction', () => {
  // Mock localStorage for Node environment
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as unknown as Storage;

  const k1 = new Kernel('test:persist:1');
  k1.commit('first', op('a', 'x', 10));
  k1.commit('second', op('b', 'y', 20));
  const savedState = k1.state();
  const savedBranch = k1.branch();

  // Reconstruct — should load from "localStorage"
  const k2 = new Kernel('test:persist:1');
  assert.equal(k2.state(), savedState);
  assert.equal(k2.branch(), savedBranch);
  assert.equal(k2.opCount, 2);
});
