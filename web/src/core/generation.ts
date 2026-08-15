import type { Op, State, GenerationParams, GenerationResult, DiffEntry } from './types.ts';

let genCounter = 0;
function genId(): string {
  genCounter++;
  return Math.random().toString(36).slice(2, 10) + genCounter.toString(36);
}

// ── Intent Parser ───────────────────────────────────────────────────

export interface Intent {
  action: 'create' | 'grid' | 'layout' | 'edit' | 'remove' | 'unknown';
  count: number;
  cols?: number;
  rows?: number;
  layout?: 'row' | 'column' | 'grid';
  target?: string;
  field?: string;
  value?: number;
  description: string;
}

export function parsePrompt(prompt: string): Intent {
  const p = prompt.toLowerCase().trim();

  // Grid: "grid 3x4", "3x4 grid", "4 by 3 grid"
  const gridMatch = p.match(/(\d+)\s*(?:[x×]|by)\s*(\d+)/);
  if (gridMatch) {
    return {
      action: 'grid',
      count: parseInt(gridMatch[1]) * parseInt(gridMatch[2]),
      cols: parseInt(gridMatch[1]),
      rows: parseInt(gridMatch[2]),
      description: `grid ${gridMatch[1]}×${gridMatch[2]}`,
    };
  }

  // Create: "create 5 nodes", "make 3 buttons", "add 10 items"
  const createMatch = p.match(/(?:create|make|add|generate|place)\s+(\d+)/);
  if (createMatch) {
    return {
      action: 'create',
      count: parseInt(createMatch[1]),
      description: `create ${createMatch[1]} nodes`,
    };
  }

  // Layout: "arrange in a row", "layout as grid", "stack vertically"
  // Row patterns: horizontal, row, side by side
  if (/(?:arrange|layout|put|place|organize|order).*(?:row|horizontal|side by side)/.test(p)
      || /^(?:row|horizontal)\s+(?:layout|arrangement)/.test(p)) {
    return { action: 'layout', count: 0, layout: 'row', description: 'layout in a row' };
  }
  // Column patterns: vertical, column, stack
  if (/(?:arrange|layout|put|place|organize|order|stack).*(?:column|vertical|stack)/.test(p)
      || /^(?:column|vertical|stack)\s+(?:layout|arrangement|vertically)?/.test(p)
      || /^stack\s+vertically$/.test(p)) {
    return { action: 'layout', count: 0, layout: 'column', description: 'layout in a column' };
  }
  // Grid patterns
  if (/(?:arrange|layout|put|place|organize|order).*(?:grid)/.test(p)
      || /^(?:grid)\s+(?:layout|arrangement)/.test(p)) {
    return { action: 'layout', count: 0, layout: 'grid', description: 'layout as grid' };
  }

  // Edit: "set x to 100", "change y to 50"
  const editMatch = p.match(/(?:set|change|update)\s+(\w+)\s+to\s+(\d+)/);
  if (editMatch) {
    return {
      action: 'edit',
      count: 0,
      field: editMatch[1],
      value: parseInt(editMatch[2]),
      description: `set ${editMatch[1]} to ${editMatch[2]}`,
    };
  }

  // Remove: "remove node 3", "delete all"
  const removeMatch = p.match(/(?:remove|delete)\s+(?:node\s+)?(\d+|all)/);
  if (removeMatch) {
    return {
      action: 'remove',
      count: removeMatch[1] === 'all' ? -1 : 1,
      target: removeMatch[1],
      description: removeMatch[1] === 'all' ? 'remove all' : `remove node ${removeMatch[1]}`,
    };
  }

  // Default: treat as create with count 1
  return { action: 'create', count: 1, description: 'create 1 node' };
}

// ── Op Builders ─────────────────────────────────────────────────────

function buildNodeOp(path: string, fields: Record<string, number>): Op {
  const fwd: Record<string, Record<string, number | null>> = { [path]: {} };
  const inv: Record<string, Record<string, number | null>> = { [path]: {} };
  for (const [field, value] of Object.entries(fields)) {
    fwd[path][field] = value;
    inv[path][field] = null;
  }
  return {
    id: genId(),
    name: 'edit:field',
    fwd,
    inv,
    from: 0,
    to: 0,
  };
}

function buildEditOp(path: string, field: string, value: number, before: number | null): Op {
  return {
    id: genId(),
    name: 'edit:field',
    fwd: { [path]: { [field]: value } },
    inv: { [path]: { [field]: before } },
    from: 0,
    to: 0,
  };
}

// ── Generation Engine ───────────────────────────────────────────────

const FIELDS_BY_LENGTH: Record<string, string[]> = {
  simple: ['x', 'y'],
  moderate: ['x', 'y', 'w', 'h'],
  complex: ['x', 'y', 'w', 'h', 'duration'],
};

export function generateOps(
  prompt: string,
  params: GenerationParams,
  currentState: State,
): GenerationResult {
  const intent = parsePrompt(prompt);
  const ops: Op[] = [];
  const affectedPaths: string[] = [];

  const lengthMultiplier = params.length === 'simple' ? 1 : params.length === 'moderate' ? 2 : 3;
  const fields = FIELDS_BY_LENGTH[params.length];

  if (intent.action === 'grid' || (intent.action === 'create' && params.mode === 'greenfield')) {
    const count = Math.min(intent.count || params.scope, 1000);
    const cols = intent.cols || Math.ceil(Math.sqrt(count));
    const baseX = 50;
    const baseY = 50;
    const spacing = params.length === 'complex' ? 80 : 60;

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const path = `golem/${params.mode}/${i}`;
      const nodeFields: Record<string, number> = {};

      if (fields.includes('x')) nodeFields.x = baseX + col * spacing;
      if (fields.includes('y')) nodeFields.y = baseY + row * spacing;
      if (fields.includes('w')) nodeFields.w = 100;
      if (fields.includes('h')) nodeFields.h = 60;
      if (fields.includes('duration')) nodeFields.duration = 300 + i * 50;

      ops.push(buildNodeOp(path, nodeFields));
      affectedPaths.push(path);
    }
  } else if (intent.action === 'create' && params.mode === 'brownfield') {
    // Brownfield: modify existing nodes
    const existingPaths = Object.keys(currentState);
    const count = Math.min(params.scope, existingPaths.length);
    for (let i = 0; i < count; i++) {
      const path = existingPaths[i];
      const current = currentState[path];
      if (!current) continue;
      const field = fields[i % fields.length];
      const currentVal = current[field] ?? 0;
      const newVal = currentVal + (i + 1) * 10;
      ops.push(buildEditOp(path, field, newVal, currentVal));
      affectedPaths.push(path);
    }
  } else if (intent.action === 'layout') {
    const existingPaths = Object.keys(currentState);
    const layout = intent.layout || 'row';
    for (let i = 0; i < existingPaths.length; i++) {
      const path = existingPaths[i];
      const current = currentState[path];
      if (!current) continue;
      let newX = current.x ?? 0;
      let newY = current.y ?? 0;
      if (layout === 'row') { newX = 50 + i * 120; newY = 100; }
      else if (layout === 'column') { newX = 100; newY = 50 + i * 80; }
      else { newX = 50 + (i % 4) * 120; newY = 50 + Math.floor(i / 4) * 80; }
      if (current.x !== newX) ops.push(buildEditOp(path, 'x', newX, current.x ?? null));
      if (current.y !== newY) ops.push(buildEditOp(path, 'y', newY, current.y ?? null));
      affectedPaths.push(path);
    }
  } else if (intent.action === 'edit' && intent.field && intent.value !== undefined) {
    const existingPaths = Object.keys(currentState);
    for (const path of existingPaths) {
      const current = currentState[path];
      if (!current) continue;
      const before = current[intent.field] ?? null;
      ops.push(buildEditOp(path, intent.field, intent.value!, before));
      affectedPaths.push(path);
    }
  } else if (intent.action === 'remove') {
    const existingPaths = intent.count === -1
      ? Object.keys(currentState)
      : [currentState[`golem/node/${intent.target}`] ? `golem/node/${intent.target}` : Object.keys(currentState)[0]].filter(Boolean);
    for (const path of existingPaths) {
      if (!currentState[path]) continue;
      const inv: Record<string, Record<string, number | null>> = { [path]: {} };
      for (const [field, value] of Object.entries(currentState[path])) {
        inv[path][field] = value;
      }
      ops.push({
        id: genId(),
        name: 'remove:node',
        fwd: { [path]: Object.fromEntries(Object.keys(currentState[path]).map(f => [f, null])) },
        inv,
        from: 0,
        to: 0,
      });
      affectedPaths.push(path);
    }
  }

  return {
    id: genId(),
    ops,
    summary: `${intent.description} → ${ops.length} ops, ${affectedPaths.length} paths`,
    affectedPaths: [...new Set(affectedPaths)],
  };
}

// ── Diff Engine ─────────────────────────────────────────────────────

export function computeDiff(
  currentState: State,
  ops: ReadonlyArray<Op>,
): DiffEntry[] {
  const entries: DiffEntry[] = [];
  for (const op of ops) {
    for (const [path, fields] of Object.entries(op.fwd)) {
      for (const [field, after] of Object.entries(fields)) {
        const before = currentState[path]?.[field] ?? null;
        if (before !== after) {
          entries.push({ path, field, before, after: after as number | null });
        }
      }
    }
  }
  return entries;
}

// ── Brownfield Import ─────────────────────────────────────────────
// Parses existing code into ops — bridges brownfield codebases into the
// document model. Detects functions, components, imports, classes, and
// JSX structure, then lays them out spatially.

export interface ImportResult {
  readonly ops: Op[]
  readonly detected: {
    readonly imports: number
    readonly functions: number
    readonly components: number
    readonly classes: number
    readonly jsxElements: number
  }
}

export function importFromCode(code: string): ImportResult {
  const ops: Op[] = []
  const lines = code.split('\n')

  // Count structural elements
  const imports = lines.filter((l) => /^import\s/.test(l.trim())).length
  const functionMatches = code.match(/(?:function\s+\w+\s*\(|const\s+\w+\s*=\s*(?:async\s*)?\(|\w+\s*:\s*(?:async\s*)?\()\s*\)/g) ?? []
  const componentMatches = code.match(/(?:function|const)\s+[A-Z]\w+\s*[=(]/g) ?? []
  const classMatches = code.match(/^class\s+\w+/gm) ?? []
  const jsxMatches = code.match(/<[A-Z]\w+|<\w+\s+[\w-]+=/g) ?? []

  const detected = {
    imports,
    functions: functionMatches.length,
    components: componentMatches.length,
    classes: classMatches.length,
    jsxElements: jsxMatches.length,
  }

  let idx = 0
  const baseX = 50
  const baseY = 100
  const spacingX = 180
  const spacingY = 100
  const cols = 4

  // Create import summary node
  if (imports > 0) {
    ops.push(buildNodeOp(`import/0`, {
      x: baseX,
      y: 50,
      w: 160 + imports * 8,
      h: 30 + imports * 6,
    }))
  }

  // Create class nodes
  for (let i = 0; i < classMatches.length; i++) {
    const col = idx % cols
    const row = Math.floor(idx / cols)
    ops.push(buildNodeOp(`class/${i}`, {
      x: baseX + col * spacingX,
      y: baseY + row * spacingY,
      w: 160,
      h: 80,
    }))
    idx++
  }

  // Create component nodes
  for (let i = 0; i < componentMatches.length; i++) {
    const col = idx % cols
    const row = Math.floor(idx / cols)
    ops.push(buildNodeOp(`component/${i}`, {
      x: baseX + col * spacingX,
      y: baseY + row * spacingY,
      w: 160,
      h: 80,
    }))
    idx++
  }

  // Create function nodes
  for (let i = 0; i < functionMatches.length; i++) {
    const col = idx % cols
    const row = Math.floor(idx / cols)
    ops.push(buildNodeOp(`function/${i}`, {
      x: baseX + col * spacingX,
      y: baseY + row * spacingY,
      w: 160,
      h: 60,
    }))
    idx++
  }

  // Create JSX nodes (up to 10)
  for (let i = 0; i < Math.min(jsxMatches.length, 10); i++) {
    const col = idx % cols
    const row = Math.floor(idx / cols)
    ops.push(buildNodeOp(`element/${i}`, {
      x: baseX + col * spacingX,
      y: baseY + row * spacingY,
      w: 120,
      h: 40,
    }))
    idx++
  }

  return { ops, detected }
}

// ── Streaming Simulation ────────────────────────────────────────────

const RESPONSE_TEMPLATES = [
  "Understood. Analyzing your intent and generating operations...",
  "Parsing prompt structure. Determining scope and layout parameters...",
  "Computing field-level diffs. Building forward and inverse operations...",
  "Generation complete. Review the diff below and accept or modify.",
];

export function getStreamingResponse(generation: GenerationResult): string {
  const lines = [
    `### Generation Result`,
    ``,
    `**Summary:** ${generation.summary}`,
    `**Mode:** greenfield operation`,
    `**Ops:** ${generation.ops.length} operations`,
    `**Paths:** ${generation.affectedPaths.length} affected`,
    ``,
    `\`\`\``,
    ...generation.ops.slice(0, 5).map(op => {
      const path = Object.keys(op.fwd)[0];
      const fields = op.fwd[path];
      return `${path}: ${JSON.stringify(fields)}`;
    }),
    generation.ops.length > 5 ? `... and ${generation.ops.length - 5} more` : '',
    `\`\`\``,
    ``,
    generation.ops.length > 0
      ? `Accept to commit these ops to the kernel, or adjust scope and regenerate.`
      : `No ops generated. Try a different prompt like "create 5 nodes" or "grid 3x3".`,
  ];
  return lines.filter(Boolean).join('\n');
}
