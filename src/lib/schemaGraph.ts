export type PropRow = { name: string; type: string; pk: boolean };

export type GraphNode = {
  id: string;
  index: number | null;
  title: string;
  rows: PropRow[];
  external: boolean;
};

export type GraphEdge = {
  id: string;
  source: string;
  target: string;
  label: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asList(value: unknown): string[] {
  if (typeof value === 'string' && value) return [value];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
  return [];
}

function findObject(objects: Record<string, unknown>[], token: string): number {
  return objects.findIndex((obj) => obj.id === token || obj.name === token);
}

function rowsOf(obj: Record<string, unknown>): PropRow[] {
  if (!Array.isArray(obj.properties)) return [];
  return obj.properties.filter(isRecord).map((prop) => ({
    name: text(prop.name) || text(prop.id) || '(unnamed)',
    type: text(prop.logicalType),
    pk: prop.primaryKey === true,
  }));
}

/**
 * Objects become nodes. Relationship endpoints accept shorthand (`users.id`),
 * fully qualified paths, composite arrays, and external refs.
 * Property-level relationships use the owning property as `from`.
 */
export function buildSchemaGraph(schema: unknown): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const objects = Array.isArray(schema) ? schema.filter(isRecord) : [];
  const nodes: GraphNode[] = objects.map((obj, index) => ({
    id: `obj-${index}`,
    index,
    title: text(obj.name) || text(obj.id) || `Object ${index + 1}`,
    rows: rowsOf(obj),
    external: false,
  }));

  const externals = new Map<string, string>();
  const externalNode = (label: string): string => {
    const existing = externals.get(label);
    if (existing) return existing;
    const id = `ext-${externals.size}`;
    externals.set(label, id);
    nodes.push({ id, index: null, title: label, rows: [], external: true });
    return id;
  };

  const resolveRef = (ref: string): { nodeId: string; label: string } => {
    if (ref.includes('#/') || /\.(ya?ml|json)\b/i.test(ref)) {
      return { nodeId: externalNode(ref), label: ref };
    }
    const qualified = /^schema\/([^/]+)\/properties\/(.+)$/.exec(ref);
    if (qualified) {
      const index = findObject(objects, qualified[1]);
      if (index < 0) return { nodeId: externalNode(ref), label: ref };
      return { nodeId: `obj-${index}`, label: qualified[2] };
    }
    const parts = ref.split('.');
    if (parts.length >= 2) {
      const index = findObject(objects, parts[0]);
      if (index < 0) return { nodeId: externalNode(ref), label: ref };
      return { nodeId: `obj-${index}`, label: parts.slice(1).join('.') };
    }
    const index = findObject(objects, ref);
    if (index < 0) return { nodeId: externalNode(ref), label: ref };
    return { nodeId: `obj-${index}`, label: '' };
  };

  const edges: GraphEdge[] = [];
  const addEdge = (source: string, target: string, label: string) => {
    if (!source || !target) return;
    edges.push({ id: `e-${edges.length}`, source, target, label });
  };

  objects.forEach((obj, index) => {
    if (Array.isArray(obj.relationships)) {
      for (const rel of obj.relationships.filter(isRecord)) {
        const froms = asList(rel.from);
        const tos = asList(rel.to);
        const count = Math.max(froms.length, tos.length);
        for (let i = 0; i < count; i++) {
          const from = froms[i] ? resolveRef(froms[i]) : { nodeId: `obj-${index}`, label: '' };
          if (!tos[i]) continue;
          const to = resolveRef(tos[i]);
          addEdge(from.nodeId, to.nodeId, [from.label, to.label].filter(Boolean).join(' → '));
        }
      }
    }

    if (!Array.isArray(obj.properties)) return;
    for (const prop of obj.properties.filter(isRecord)) {
      if (!Array.isArray(prop.relationships)) continue;
      const fromLabel = text(prop.name) || text(prop.id);
      for (const rel of prop.relationships.filter(isRecord)) {
        for (const target of asList(rel.to)) {
          const to = resolveRef(target);
          addEdge(
            `obj-${index}`,
            to.nodeId,
            fromLabel && to.label ? `${fromLabel} → ${to.label}` : fromLabel || to.label,
          );
        }
      }
    }
  });

  return { nodes, edges };
}
