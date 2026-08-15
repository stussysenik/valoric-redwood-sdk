// Generation tests — prompt parsing, op building, diff computation.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePrompt, generateOps, computeDiff } from '../web/src/core/generation.ts';
import type { State } from '../web/src/core/types.ts';

// ── Prompt Parsing Tests ────────────────────────────────────────────

test('parsePrompt: "create 5 nodes" → create action, count 5', () => {
  const intent = parsePrompt('create 5 nodes');
  assert.equal(intent.action, 'create');
  assert.equal(intent.count, 5);
});

test('parsePrompt: "grid 3x4" → grid action, 12 count, 3 cols, 4 rows', () => {
  const intent = parsePrompt('grid 3x4');
  assert.equal(intent.action, 'grid');
  assert.equal(intent.count, 12);
  assert.equal(intent.cols, 3);
  assert.equal(intent.rows, 4);
});

test('parsePrompt: "4 by 3 grid" → grid action', () => {
  const intent = parsePrompt('4 by 3 grid');
  assert.equal(intent.action, 'grid');
  assert.equal(intent.count, 12);
});

test('parsePrompt: "arrange in a row" → layout action, row', () => {
  const intent = parsePrompt('arrange in a row');
  assert.equal(intent.action, 'layout');
  assert.equal(intent.layout, 'row');
});

test('parsePrompt: "stack vertically" → layout action, column', () => {
  const intent = parsePrompt('stack vertically');
  assert.equal(intent.action, 'layout');
  assert.equal(intent.layout, 'column');
});

test('parsePrompt: "set x to 100" → edit action, field x, value 100', () => {
  const intent = parsePrompt('set x to 100');
  assert.equal(intent.action, 'edit');
  assert.equal(intent.field, 'x');
  assert.equal(intent.value, 100);
});

test('parsePrompt: "remove all" → remove action, count -1', () => {
  const intent = parsePrompt('remove all');
  assert.equal(intent.action, 'remove');
  assert.equal(intent.count, -1);
});

test('parsePrompt: "make 3 buttons" → create action, count 3', () => {
  const intent = parsePrompt('make 3 buttons');
  assert.equal(intent.action, 'create');
  assert.equal(intent.count, 3);
});

test('parsePrompt: unknown prompt defaults to create 1', () => {
  const intent = parsePrompt('hello world');
  assert.equal(intent.action, 'create');
  assert.equal(intent.count, 1);
});

// ── Op Generation Tests ─────────────────────────────────────────────

test('generateOps: greenfield create produces correct number of ops', () => {
  const result = generateOps('create 5 nodes', { scope: 5, length: 'moderate', mode: 'greenfield' }, {});
  assert.equal(result.ops.length, 5);
  assert.equal(result.affectedPaths.length, 5);
});

test('generateOps: greenfield grid produces grid ops', () => {
  const result = generateOps('grid 3x4', { scope: 50, length: 'moderate', mode: 'greenfield' }, {});
  assert.equal(result.ops.length, 12);
});

test('generateOps: ops have unique paths', () => {
  const result = generateOps('create 10 nodes', { scope: 10, length: 'moderate', mode: 'greenfield' }, {});
  const paths = result.ops.map(op => Object.keys(op.fwd)[0]);
  const unique = new Set(paths);
  assert.equal(unique.size, paths.length, 'all paths should be unique');
});

test('generateOps: moderate length produces x,y,w,h fields', () => {
  const result = generateOps('create 1 node', { scope: 5, length: 'moderate', mode: 'greenfield' }, {});
  const op = result.ops[0];
  const path = Object.keys(op.fwd)[0];
  const fields = Object.keys(op.fwd[path]);
  assert.ok(fields.includes('x'));
  assert.ok(fields.includes('y'));
  assert.ok(fields.includes('w'));
  assert.ok(fields.includes('h'));
});

test('generateOps: simple length produces only x,y', () => {
  const result = generateOps('create 1 node', { scope: 5, length: 'simple', mode: 'greenfield' }, {});
  const op = result.ops[0];
  const path = Object.keys(op.fwd)[0];
  const fields = Object.keys(op.fwd[path]);
  assert.deepEqual(fields.sort(), ['x', 'y']);
});

test('generateOps: complex length includes duration', () => {
  const result = generateOps('create 1 node', { scope: 5, length: 'complex', mode: 'greenfield' }, {});
  const op = result.ops[0];
  const path = Object.keys(op.fwd)[0];
  const fields = Object.keys(op.fwd[path]);
  assert.ok(fields.includes('duration'));
});

test('generateOps: scope caps at 1000', () => {
  const result = generateOps('create 2000 nodes', { scope: 2000, length: 'simple', mode: 'greenfield' }, {});
  assert.equal(result.ops.length, 1000, `expected 1000 ops (capped), got ${result.ops.length}`);
});

test('generateOps: brownfield modifies existing nodes', () => {
  const existing: State = {
    'node/0': { x: 10, y: 20 },
    'node/1': { x: 30, y: 40 },
  };
  const result = generateOps('create 5 nodes', { scope: 5, length: 'moderate', mode: 'brownfield' }, existing);
  // Brownfield should modify existing nodes, not create new ones
  assert.ok(result.ops.length > 0);
  // All affected paths should be from existing state
  for (const path of result.affectedPaths) {
    assert.ok(existing[path], `path ${path} should exist in state`);
  }
});

test('generateOps: layout row arranges nodes horizontally', () => {
  const existing: State = {
    'node/0': { x: 0, y: 0 },
    'node/1': { x: 0, y: 0 },
    'node/2': { x: 0, y: 0 },
  };
  const result = generateOps('arrange in a row', { scope: 5, length: 'moderate', mode: 'brownfield' }, existing);
  assert.ok(result.ops.length > 0);
});

// ── Diff Computation Tests ───────────────────────────────────────────

test('computeDiff: new nodes show as additions', () => {
  const currentState: State = {};
  const ops = generateOps('create 3 nodes', { scope: 3, length: 'simple', mode: 'greenfield' }, currentState).ops;
  const diff = computeDiff(currentState, ops);

  assert.equal(diff.length, 6); // 3 nodes * 2 fields (x,y)
  for (const entry of diff) {
    assert.equal(entry.before, null, 'new nodes should have null before');
    assert.notEqual(entry.after, null, 'new nodes should have non-null after');
  }
});

test('computeDiff: modifications show before/after', () => {
  const currentState: State = { 'node/0': { x: 10, y: 20 } };
  const ops = [{
    id: 'test', name: 'edit:field',
    fwd: { 'node/0': { x: 100 } },
    inv: { 'node/0': { x: 10 } },
    from: 0, to: 0,
  }];
  const diff = computeDiff(currentState, ops);

  assert.equal(diff.length, 1);
  assert.equal(diff[0].before, 10);
  assert.equal(diff[0].after, 100);
});

test('computeDiff: no changes produces empty diff', () => {
  const currentState: State = { 'node/0': { x: 10 } };
  const ops = [{
    id: 'test', name: 'edit:field',
    fwd: { 'node/0': { x: 10 } }, // same value
    inv: { 'node/0': { x: 10 } },
    from: 0, to: 0,
  }];
  const diff = computeDiff(currentState, ops);
  assert.equal(diff.length, 0);
});

// ── Integration: generate → diff → accept → state matches ────────────

test('integration: generate → diff → accept → state matches', async () => {
  // This tests the full flow: generate ops, compute diff, apply to kernel
  const { Kernel } = await import('../web/src/core/kernel.ts');
  const k = new Kernel();

  const gen = generateOps('create 3 nodes', { scope: 3, length: 'moderate', mode: 'greenfield' }, {});

  // Compute diff against empty state
  const diff = computeDiff({}, gen.ops);
  assert.ok(diff.length > 0);

  // Apply ops to kernel
  for (const op of gen.ops) {
    k.commit('test', JSON.stringify(op));
  }

  // Verify state has all nodes
  const state = JSON.parse(k.state());
  assert.equal(Object.keys(state).length, 3);
});
