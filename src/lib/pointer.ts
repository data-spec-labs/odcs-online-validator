export type Pointer = (string | number)[];

/** Stable string key for a JSON pointer. Slashes inside a segment are escaped. */
export function pointerKey(pointer: Pointer): string {
  return pointer
    .map((seg) => String(seg).replace(/~/g, '~0').replace(/\//g, '~1'))
    .join('/');
}

export function getAt(data: unknown, path: Pointer): unknown {
  let cur: unknown = data;
  for (const seg of path) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string | number, unknown>)[seg];
  }
  return cur;
}

const FUNDAMENTALS = new Set([
  'apiVersion',
  'kind',
  'id',
  'name',
  'version',
  'status',
  'domain',
  'tenant',
  'tags',
  'contractCreatedTs',
  'dataProduct',
]);

/** Sidebar section that owns this pointer. Unknown root keys land on fundamentals. */
export function sectionForPointer(pointer: Pointer): string {
  if (pointer.length === 0) return 'fundamentals';
  const root = pointer[0];
  if (typeof root !== 'string') return 'fundamentals';
  if (FUNDAMENTALS.has(root)) return 'fundamentals';
  if (root === 'description' || root === 'authoritativeDefinitions') return 'description';
  if (root === 'slaProperties' || root === 'slaDefaultElement') return 'sla';
  if (root === 'price') return 'pricing';
  if (root === 'customProperties') return 'custom';
  if (root === 'schema' || root === 'servers' || root === 'team' || root === 'roles' || root === 'support' || root === 'context') {
    return root;
  }
  return 'fundamentals';
}

/** v2.2 contracts use a different document shape and stay in the text editor. */
export function isLegacyContract(data: unknown, apiVersion: string | undefined): boolean {
  if (apiVersion?.startsWith('v2')) return true;
  if (!apiVersion && data && typeof data === 'object' && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    if ('dataset' in record || 'uuid' in record || 'quantumName' in record) return true;
  }
  return false;
}
