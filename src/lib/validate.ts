// Ajv2019 is the pre-configured class for JSON Schema draft 2019-09.
// The ODCS JSON Schemas declare "$schema": "https://json-schema.org/draft/2019-09/schema"
// and the default Ajv class does not load that meta-schema, causing a runtime error.
import Ajv2019 from 'ajv/dist/2019';
import addFormats from 'ajv-formats';
import type { Pointer } from './pointer';
import { resolveSchema } from './schemaBundle';

export interface ValidationError {
  path: string;
  message: string;
  keyword: string;
  params?: Record<string, unknown>;
  /** Parsed JSON pointer of the failing instance (parent, for missing/extra keys). */
  pointer: Pointer;
  /** Offending property name for required / additionalProperties / unevaluatedProperties. */
  key?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  resolvedVersion: string;
  versionWarning?: string;
}

// Build one Ajv2019 instance per schema version (cached).
const ajvCache = new Map<string, { validate: ReturnType<Ajv2019['compile']> }>();

function getValidator(version: string, schema: unknown) {
  if (ajvCache.has(version)) return ajvCache.get(version)!;
  // validateSchema: false — do not try to fetch/resolve the "$schema" meta-schema URI
  // at runtime. The ODCS schemas come from the official repo and are trusted.
  const ajv = new Ajv2019({ allErrors: true, strict: false, validateSchema: false });
  addFormats(ajv);
  const validate = ajv.compile(schema as object);
  const entry = { validate };
  ajvCache.set(version, entry);
  return entry;
}

/** Convert AJV instancePath (/schema/0/name) to a human-readable form (schema[0].name). */
function prettifyPath(instancePath: string): string {
  if (!instancePath) return '(root)';
  return instancePath
    .replace(/^\//, '')
    .replace(/\/(\d+)/g, '[$1]')
    .replace(/\//g, '.');
}

export function parseInstancePath(instancePath: string): Pointer {
  if (!instancePath) return [];
  return instancePath.split('/').slice(1).map((seg) => {
    const decoded = seg.replace(/~1/g, '/').replace(/~0/g, '~');
    return /^\d+$/.test(decoded) ? Number(decoded) : decoded;
  });
}

function offendingKey(keyword: string, params: Record<string, unknown> | undefined): string | undefined {
  if (!params) return undefined;
  if (keyword === 'required' && typeof params.missingProperty === 'string') return params.missingProperty;
  if (keyword === 'additionalProperties' && typeof params.additionalProperty === 'string') {
    return params.additionalProperty;
  }
  if (keyword === 'unevaluatedProperties') {
    if (typeof params.unevaluatedProperty === 'string') return params.unevaluatedProperty;
    if (typeof params.additionalProperty === 'string') return params.additionalProperty;
  }
  return undefined;
}

export function validateContract(data: unknown, apiVersion: string | undefined): ValidationResult {
  const { schema, resolvedVersion, warning } = resolveSchema(apiVersion);
  const { validate } = getValidator(resolvedVersion, schema);

  const valid = validate(data) as boolean;

  const errors: ValidationError[] = valid
    ? []
    : (validate.errors ?? []).map((e) => {
        const params = e.params as Record<string, unknown> | undefined;
        const pointer = parseInstancePath(e.instancePath);
        const key = offendingKey(e.keyword, params);
        const path = key && (e.keyword === 'required' || e.keyword === 'additionalProperties' || e.keyword === 'unevaluatedProperties')
          ? prettifyPath(e.instancePath ? `${e.instancePath}/${key}` : `/${key}`)
          : prettifyPath(e.instancePath);
        return {
          path,
          message: e.message ?? 'Validation error',
          keyword: e.keyword,
          params,
          pointer,
          key,
        };
      });

  return { valid, errors, resolvedVersion, versionWarning: warning };
}
