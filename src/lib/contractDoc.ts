import { isSeq, parseDocument } from 'yaml';
import { needsPrettyPrint, parseContract, prettyContract } from './parse';
import type { Pointer } from './pointer';
import { yamlHasComments } from './yamlPosition';

export type EditOp =
  | { op: 'set'; path: Pointer; value: unknown; deleteIfEmpty?: boolean }
  | { op: 'delete'; path: Pointer }
  | { op: 'append'; path: Pointer; value: unknown }
  | { op: 'move'; path: Pointer; from: number; to: number };

function isEmptyValue(value: unknown): boolean {
  return value === '' || value === undefined || value === null;
}

function editYaml(text: string, op: EditOp): string {
  const doc = parseDocument(text);
  if (doc.errors.length > 0) return text;

  if (op.op === 'set') {
    if (op.deleteIfEmpty !== false && isEmptyValue(op.value)) doc.deleteIn(op.path);
    else doc.setIn(op.path, op.value);
  } else if (op.op === 'delete') {
    doc.deleteIn(op.path);
  } else if (op.op === 'append') {
    if (!doc.hasIn(op.path)) doc.setIn(op.path, []);
    doc.addIn(op.path, op.value);
  } else if (op.op === 'move' && op.from !== op.to) {
    const seq = doc.getIn(op.path, true);
    if (isSeq(seq) && op.from >= 0 && op.from < seq.items.length) {
      const [item] = seq.items.splice(op.from, 1);
      const dest = Math.max(0, Math.min(op.to, seq.items.length));
      if (item) seq.items.splice(dest, 0, item);
    }
  }

  return doc.toString();
}

function childContainer(next: string | number): unknown[] | Record<string, unknown> {
  return typeof next === 'number' ? [] : {};
}

function setAt(root: unknown, path: Pointer, value: unknown) {
  if (path.length === 0 || root == null || typeof root !== 'object') return;
  let cur: any = root;
  for (let i = 0; i < path.length - 1; i++) {
    const seg = path[i];
    const next = path[i + 1];
    if (cur[seg] == null || typeof cur[seg] !== 'object') cur[seg] = childContainer(next);
    cur = cur[seg];
  }
  cur[path[path.length - 1]] = value;
}

function deleteAt(root: unknown, path: Pointer) {
  if (path.length === 0 || root == null || typeof root !== 'object') return;
  let cur: any = root;
  for (let i = 0; i < path.length - 1; i++) {
    if (cur == null || typeof cur !== 'object') return;
    cur = cur[path[i]];
  }
  if (cur == null || typeof cur !== 'object') return;
  const last = path[path.length - 1];
  if (Array.isArray(cur) && typeof last === 'number') cur.splice(last, 1);
  else delete cur[last as string];
}

function editJson(text: string, op: EditOp): string {
  const data = JSON.parse(text) as unknown;
  if (op.op === 'set') {
    if (op.deleteIfEmpty !== false && isEmptyValue(op.value)) deleteAt(data, op.path);
    else setAt(data, op.path, op.value);
  } else if (op.op === 'delete') {
    deleteAt(data, op.path);
  } else if (op.op === 'append') {
    const current = pathGet(data, op.path);
    const next = Array.isArray(current) ? [...current, op.value] : [op.value];
    if (op.path.length === 0) return JSON.stringify(next, null, 2);
    setAt(data, op.path, next);
  } else if (op.op === 'move' && op.from !== op.to) {
    const current = pathGet(data, op.path);
    if (Array.isArray(current) && op.from >= 0 && op.from < current.length) {
      const copy = [...current];
      const [item] = copy.splice(op.from, 1);
      copy.splice(Math.max(0, Math.min(op.to, copy.length)), 0, item);
      setAt(data, op.path, copy);
    }
  }
  return JSON.stringify(data, null, 2);
}

function pathGet(data: unknown, path: Pointer): unknown {
  let cur = data;
  for (const seg of path) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string | number, unknown>)[seg];
  }
  return cur;
}

/** Apply one structural edit. The untouched keys, order, and YAML comments stay put. */
export function editContract(text: string, format: 'yaml' | 'json', op: EditOp): string {
  if (format === 'json') return editJson(text, op);
  return editYaml(text, op);
}

/** Pretty-print a pasted or loaded contract. Skips YAML that contains comments. */
export function prepareLoadedContract(text: string): string {
  const parsed = parseContract(text);
  if (!parsed.ok) return text;
  if (parsed.format === 'yaml' && yamlHasComments(text)) return text;
  if (!needsPrettyPrint(text, parsed.data, parsed.format)) return text;
  return prettyContract(parsed.data, parsed.format);
}
