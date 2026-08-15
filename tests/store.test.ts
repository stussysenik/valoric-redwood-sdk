// Store tests — field bounds, commit flow, chat/generation integration.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Kernel } from '../web/src/core/kernel.ts';
import { Store, FIELD_BOUNDS } from '../web/src/core/store.ts';

// ── Field Bounds Tests ─────────────────────────────────────────────

test('store: FIELD_BOUNDS has all expected fields', () => {
  const expected = ['x', 'y', 'w', 'h', 'at', 'duration', 'curve', 'start', 'end'];
  for (const f of expected) {
    assert.ok(FIELD_BOUNDS[f], `FIELD_BOUNDS missing ${f}`);
  }
});

test('store: field bounds enforce min/max', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  // Valid commit
  s.setField('node/0', 'x', '100');
  assert.equal(s.getState().doc?.['node/0']?.['x'], 100);
  assert.equal(s.getState().error, null);
});

test('store: out-of-bounds field is rejected with error', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  // x max is 10000
  s.setField('node/0', 'x', '99999');
  assert.ok(s.getState().error, 'should have error for out-of-bounds');
  assert.ok(s.getState().error?.includes('out of'), `error message should mention "out of", got: ${s.getState().error}`);
});

test('store: non-numeric field value is rejected', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  s.setField('node/0', 'x', 'abc');
  assert.ok(s.getState().error, 'should have error for non-numeric');
});

test('store: structured node (with children) is not editable', () => {
  const k = new Kernel();
  // Commit a parent + child so parent becomes structured
  k.commit('parent', JSON.stringify({
    id: 'p1', name: 'create',
    fwd: { 'parent': { x: 10 } },
    inv: { 'parent': { x: null } },
    from: 0, to: 0,
  }));
  k.commit('child', JSON.stringify({
    id: 'c1', name: 'create',
    fwd: { 'parent/child': { x: 20 } },
    inv: { 'parent/child': { x: null } },
    from: 0, to: 0,
  }));

  const s = new Store(k);
  s.boot();

  // Try to select parent (which has a child)
  s.selectField('parent', 'x');
  assert.ok(s.getState().error, 'structured node should produce error');
});

test('store: undo updates canUndo/canRedo', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  assert.equal(s.getState().canUndo, false);
  assert.equal(s.getState().canRedo, false);

  s.setField('node/0', 'x', '50');
  assert.equal(s.getState().canUndo, true);
  assert.equal(s.getState().canRedo, false);

  s.undo();
  assert.equal(s.getState().canUndo, false);
  assert.equal(s.getState().canRedo, true);
});

test('store: error can be cleared', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  s.setField('node/0', 'x', '99999');
  assert.ok(s.getState().error);

  s.clearError();
  assert.equal(s.getState().error, null);
});

test('store: setFieldValue updates fieldValue in state', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  s.setFieldValue('42');
  assert.equal(s.getState().fieldValue, '42');
});

// ── Generation Integration Tests ────────────────────────────────────

test('store: sendMessage creates user + streaming assistant message', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  s.sendMessage('create 3 nodes');

  const msgs = s.getState().chatMessages;
  assert.ok(msgs.length >= 2, 'should have user + assistant msg');
  assert.equal(msgs[0].role, 'user');
  assert.equal(msgs[0].content, 'create 3 nodes');
  assert.equal(msgs[1].role, 'assistant');
  assert.equal(s.getState().isGenerating, true);
});

test('store: acceptGeneration commits ops to kernel', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  s.sendMessage('create 3 nodes');

  // The generation should create ops
  const gen = s.getState().pendingGeneration;
  assert.ok(gen, 'should have pending generation');
  assert.ok(gen!.ops.length > 0, 'generation should have ops');

  const beforeState = s.getState().doc;
  s.acceptGeneration();

  // Doc should now have nodes
  const afterState = s.getState().doc;
  assert.ok(Object.keys(afterState).length > Object.keys(beforeState).length,
    'accept should add nodes to doc');
  assert.equal(s.getState().pendingGeneration, null);
});

test('store: rejectGeneration discards ops', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  s.sendMessage('create 3 nodes');

  const beforeState = s.getState().doc;
  s.rejectGeneration();

  assert.deepEqual(s.getState().doc, beforeState);
  assert.equal(s.getState().pendingGeneration, null);
});

test('store: generation params can be updated', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  s.setGenerationParams({ scope: 10, mode: 'brownfield', length: 'complex' });

  const params = s.getState().generationParams;
  assert.equal(params.scope, 10);
  assert.equal(params.mode, 'brownfield');
  assert.equal(params.length, 'complex');
});

test('store: clearChat removes messages and pending generation', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  s.sendMessage('create 3 nodes');
  s.clearChat();

  assert.equal(s.getState().chatMessages.length, 0);
  assert.equal(s.getState().pendingGeneration, null);
  assert.equal(s.getState().isGenerating, false);
});

// ── Brownfield Import Tests ────────────────────────────────────────

test('store: importCode parses code and commits ops', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  const code = `
import React from 'react';
function App() { return <div>Hello</div>; }
export default App;
`;
  const result = s.importCode(code);

  assert.ok(result.imported > 0, 'should import at least one node');
  assert.equal(result.refused, null);

  // Verify ops were committed to the kernel
  const state = s.getState().doc;
  assert.ok(Object.keys(state).length > 0, 'document should have nodes after import');
});

test('store: importCode with empty string', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  const result = s.importCode('');
  assert.equal(result.imported, 0);
});

test('store: importCode is undoable', () => {
  const k = new Kernel();
  const s = new Store(k);
  s.boot();

  const code = 'function helper() { return 42; }';
  s.importCode(code);

  const afterImport = Object.keys(s.getState().doc).length;
  assert.ok(afterImport > 0);

  s.undo();
  const afterUndo = Object.keys(s.getState().doc).length;
  assert.equal(afterUndo, 0, 'undo should revert the import');
});
