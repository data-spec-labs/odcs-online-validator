import { resolveSchema, type JsonSchema } from './schemaBundle';

export type Feature =
  | 'context'
  | 'propertyEnum'
  | 'synonyms'
  | 'relationships'
  | 'teamObject'
  | 'authoritativeDefinitions';

export type FieldKind = 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object' | 'unknown';

export type FieldSpec = {
  name: string;
  type: FieldKind;
  required: boolean;
  enumValues?: string[];
};

export type OptionField = {
  name: string;
  kind: 'string' | 'number' | 'boolean' | 'array';
  enumValues?: string[];
};

export type SchemaMeta = {
  version: string;
  isV3: boolean;
  statusRequired: boolean;
  apiVersions: string[];
  kinds: string[];
  logicalTypes: string[];
  semanticTypes: string[];
  serverTypes: string[];
  qualityTypes: string[];
  qualityMetrics: string[];
  qualityDimensions: string[];
  qualityOperators: string[];
  relationshipTypes: string[];
  supports: (feature: Feature) => boolean;
  serverFields: (type: string) => FieldSpec[];
  logicalTypeOptions: (logicalType: string) => OptionField[];
  logicalTypeOptionFields: (logicalType: string) => string[];
};

/** Spec suggestions. These are not JSON Schema enums. */
export const STATUS_SUGGESTIONS = ['proposed', 'draft', 'active', 'deprecated', 'retired'];
export const ACCESS_SUGGESTIONS = ['read', 'write'];
export const SUPPORT_TOOLS = ['email', 'slack', 'teams', 'discord', 'ticket', 'googlechat', 'other'];
export const SUPPORT_SCOPES = ['interactive', 'announcements', 'issues', 'notifications'];
export const SLA_UNITS = ['ms', 's', 'm', 'h', 'd', 'w', 'mo', 'y'];
export const QUALITY_UNITS = ['rows', 'percent'];
export const PRICE_UNITS = ['megabyte', 'gigabyte', 'request', 'row'];

type Json = Record<string, any>;

function readRef(root: Json, ref: string): unknown {
  if (!ref.startsWith('#/')) return undefined;
  const parts = ref.slice(2).split('/').map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));
  let cur: unknown = root;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Json)[part];
  }
  return cur;
}

function deref(root: Json, node: unknown, seen = new Set<string>()): Json | undefined {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return undefined;
  const obj = node as Json;
  if (typeof obj.$ref !== 'string') return obj;
  if (seen.has(obj.$ref)) return obj;
  const target = readRef(root, obj.$ref);
  if (!target) return obj;
  const next = new Set(seen);
  next.add(obj.$ref);
  const resolved = deref(root, target, next) ?? {};
  const { $ref: _ref, ...rest } = obj;
  return Object.keys(rest).length === 0 ? resolved : { ...resolved, ...rest };
}

function stringEnum(node: unknown): string[] {
  const resolved = node as Json | undefined;
  if (!resolved || !Array.isArray(resolved.enum)) return [];
  return resolved.enum.filter((item): item is string => typeof item === 'string');
}

function fieldKind(prop: Json | undefined): FieldKind {
  if (!prop) return 'unknown';
  const type = Array.isArray(prop.type) ? prop.type.find((item: unknown) => item !== 'null') : prop.type;
  if (type === 'integer' || type === 'number' || type === 'boolean' || type === 'string' || type === 'array' || type === 'object') {
    return type;
  }
  if (Array.isArray(prop.enum)) return 'string';
  return 'unknown';
}

function ifMatchesLogicalType(ifNode: unknown, logicalType: string): boolean {
  if (!ifNode || typeof ifNode !== 'object') return false;
  const node = ifNode as Json;
  if (Array.isArray(node.anyOf)) return node.anyOf.some((item) => ifMatchesLogicalType(item, logicalType));
  if (Array.isArray(node.allOf)) return node.allOf.some((item) => ifMatchesLogicalType(item, logicalType));
  if (Array.isArray(node.oneOf)) return node.oneOf.some((item) => ifMatchesLogicalType(item, logicalType));
  const logical = node.properties?.logicalType;
  if (!logical) return false;
  if (logical.const === logicalType) return true;
  return Array.isArray(logical.enum) && logical.enum.includes(logicalType);
}

function optionKind(prop: Json): OptionField['kind'] {
  const kind = fieldKind(prop);
  if (kind === 'number' || kind === 'integer') return 'number';
  if (kind === 'boolean') return 'boolean';
  if (kind === 'array') return 'array';
  return 'string';
}

function build(version: string, schema: JsonSchema): SchemaMeta {
  const root = schema as Json;
  const defs = (root.$defs ?? {}) as Json;
  const props = (root.properties ?? {}) as Json;
  const required = Array.isArray(root.required) ? root.required : [];

  const baseProperty = (defs.SchemaBaseProperty ?? {}) as Json;
  const server = deref(root, defs.Server) ?? {};
  const quality = (defs.DataQuality ?? {}) as Json;
  const library = (defs.DataQualityLibrary ?? {}) as Json;
  const operators = (defs.DataQualityOperators ?? {}) as Json;
  const relationships = (defs.RelationshipBase ?? {}) as Json;
  const element = (defs.SchemaElement ?? {}) as Json;
  const schemaObject = (defs.SchemaObject ?? {}) as Json;

  const features: Record<Feature, boolean> = {
    context: !!props.context,
    propertyEnum: !!defs.EnumValue || !!baseProperty.properties?.enum,
    synonyms: !!element.properties?.synonyms || !!defs.Synonym,
    relationships: !!schemaObject.properties?.relationships || !!defs.Relationship || !!defs.RelationshipSchemaLevel,
    teamObject: Array.isArray(props.team?.oneOf),
    authoritativeDefinitions: !!props.authoritativeDefinitions,
  };

  const logicalTypeOptions = (logicalType: string): OptionField[] => {
    if (!Array.isArray(baseProperty.allOf)) return [];
    const found = new Map<string, OptionField>();
    for (const branch of baseProperty.allOf) {
      if (!ifMatchesLogicalType(branch?.if, logicalType)) continue;
      const thenNode = deref(root, branch.then);
      const opts = deref(root, thenNode?.properties?.logicalTypeOptions);
      const optionProps = opts?.properties;
      if (!optionProps || typeof optionProps !== 'object') continue;
      for (const [name, raw] of Object.entries(optionProps)) {
        const prop = deref(root, raw) ?? {};
        const enumValues = stringEnum(prop);
        found.set(name, {
          name,
          kind: optionKind(prop),
          enumValues: enumValues.length ? enumValues : undefined,
        });
      }
    }
    return [...found.values()];
  };

  const serverFields = (type: string): FieldSpec[] => {
    const baseNames = new Set(Object.keys(server.properties ?? {}));
    const branches = Array.isArray(server.allOf) ? server.allOf : [];
    const branch = branches.find((item: Json) => {
      const typeNode = item?.if?.properties?.type;
      if (!typeNode) return false;
      if (typeNode.const === type) return true;
      return Array.isArray(typeNode.enum) && typeNode.enum.includes(type);
    });
    if (!branch) return [];
    const thenNode = deref(root, branch.then);
    if (!thenNode?.properties) return [];
    const req = new Set<string>(Array.isArray(thenNode.required) ? thenNode.required : []);
    return Object.entries(thenNode.properties as Json)
      .filter(([name]) => !baseNames.has(name))
      .map(([name, raw]) => {
        const prop = deref(root, raw) ?? {};
        const enumValues = stringEnum(prop);
        return {
          name,
          type: fieldKind(prop),
          required: req.has(name),
          enumValues: enumValues.length ? enumValues : undefined,
        };
      })
      .filter((field) => field.type === 'string' || field.type === 'number' || field.type === 'integer' || field.type === 'boolean');
  };

  return {
    version,
    isV3: version.startsWith('v3'),
    statusRequired: required.includes('status'),
    apiVersions: stringEnum(props.apiVersion),
    kinds: stringEnum(props.kind),
    logicalTypes: stringEnum(baseProperty.properties?.logicalType),
    semanticTypes: stringEnum(baseProperty.properties?.semanticType),
    serverTypes: stringEnum(server.properties?.type),
    qualityTypes: stringEnum(quality.properties?.type),
    qualityMetrics: stringEnum(library.properties?.metric),
    qualityDimensions: stringEnum(quality.properties?.dimension),
    qualityOperators: Array.isArray(operators.oneOf)
      ? operators.oneOf
          .map((branch: Json) => (Array.isArray(branch.required) ? branch.required[0] : undefined))
          .filter((name: unknown): name is string => typeof name === 'string')
      : [],
    relationshipTypes: stringEnum(relationships.properties?.type),
    supports: (feature) => features[feature],
    serverFields,
    logicalTypeOptions,
    logicalTypeOptionFields: (logicalType) => logicalTypeOptions(logicalType).map((field) => field.name),
  };
}

const cache = new Map<string, SchemaMeta>();

export function getSchemaMeta(apiVersion: string | undefined): SchemaMeta {
  const { schema, resolvedVersion } = resolveSchema(apiVersion);
  const hit = cache.get(resolvedVersion);
  if (hit) return hit;
  const meta = build(resolvedVersion, schema);
  cache.set(resolvedVersion, meta);
  return meta;
}
