import schemaV320 from '../schemas/v3.2.0.json';
import schemaV310 from '../schemas/v3.1.0.json';
import schemaV302 from '../schemas/v3.0.2.json';
import schemaV300 from '../schemas/v3.0.0.json';
import schemaV222 from '../schemas/v2.2.2.json';

export type JsonSchema = Record<string, unknown>;

export const LATEST_VERSION = 'v3.2.0';

/** apiVersion → bundled JSON Schema. Nearby patches share the closest pin. */
export const SCHEMA_MAP: Record<string, JsonSchema> = {
  'v3.2.0': schemaV320 as JsonSchema,
  'v3.1.0': schemaV310 as JsonSchema,
  'v3.0.2': schemaV302 as JsonSchema,
  'v3.0.1': schemaV302 as JsonSchema,
  'v3.0.0': schemaV300 as JsonSchema,
  'v2.2.2': schemaV222 as JsonSchema,
  'v2.2.1': schemaV222 as JsonSchema,
  'v2.2.0': schemaV222 as JsonSchema,
};

export function resolveSchema(apiVersion: string | undefined): {
  schema: JsonSchema;
  resolvedVersion: string;
  warning?: string;
} {
  if (!apiVersion) {
    return {
      schema: SCHEMA_MAP[LATEST_VERSION],
      resolvedVersion: LATEST_VERSION,
      warning: `No apiVersion found — validating against latest (${LATEST_VERSION}).`,
    };
  }
  if (apiVersion in SCHEMA_MAP) {
    return { schema: SCHEMA_MAP[apiVersion], resolvedVersion: apiVersion };
  }
  return {
    schema: SCHEMA_MAP[LATEST_VERSION],
    resolvedVersion: LATEST_VERSION,
    warning: `Unknown apiVersion "${apiVersion}" — validating against latest (${LATEST_VERSION}).`,
  };
}
