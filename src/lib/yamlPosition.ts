import { isNode, parseDocument, visit } from 'yaml';
import type { Pointer } from './pointer';

/** True when the YAML document carries comments. Pretty-print would drop them. */
export function yamlHasComments(text: string): boolean {
  if (!text.includes('#')) return false;
  const doc = parseDocument(text);
  if (doc.comment || doc.commentBefore) return true;
  if (!doc.contents) return false;
  let found = false;
  visit(doc.contents, (_, node) => {
    if (!node || typeof node !== 'object') return;
    const commented = node as { comment?: string | null; commentBefore?: string | null };
    if (commented.comment || commented.commentBefore) found = true;
  });
  return found;
}

/**
 * Byte range of a YAML node. `range` on a yaml node is [start, valueEnd, nodeEnd].
 * Missing keys fall back to the parent node so required-field errors still mark a line.
 */
export function rangeForPointer(text: string, pointer: Pointer): { from: number; to: number } | null {
  try {
    const doc = parseDocument(text);
    let node: unknown = pointer.length ? doc.getIn(pointer, true) : doc.contents;
    if (!isNode(node) && pointer.length > 0) {
      node = doc.getIn(pointer.slice(0, -1), true);
    }
    if (!isNode(node) || !node.range) return null;
    const [from, , end] = node.range;
    return { from, to: Math.max(end, from + 1) };
  } catch {
    return null;
  }
}

/** 1-based line number for a pointer, or null when the node cannot be placed. */
export function lineOfPointer(text: string, pointer: Pointer): number | null {
  const range = rangeForPointer(text, pointer);
  if (!range) return null;
  let line = 1;
  for (let i = 0; i < range.from && i < text.length; i++) {
    if (text[i] === '\n') line++;
  }
  return line;
}
