import { describe, expect, it } from 'vitest';
import { getSchemaMeta } from './schemaMeta';

describe('schemaMeta', () => {
  it('reads version-specific logical types and feature flags', () => {
    const v320 = getSchemaMeta('v3.2.0');
    const v310 = getSchemaMeta('v3.1.0');
    const v302 = getSchemaMeta('v3.0.2');
    const v300 = getSchemaMeta('v3.0.0');

    expect(v320.logicalTypes).toEqual(expect.arrayContaining(['map', 'vector', 'timestamp']));
    expect(v310.logicalTypes).toContain('timestamp');
    expect(v310.logicalTypes).not.toContain('vector');
    expect(v300.logicalTypes).not.toContain('timestamp');
    expect(v300.logicalTypes).not.toContain('time');

    expect(v320.supports('context')).toBe(true);
    expect(v320.supports('propertyEnum')).toBe(true);
    expect(v320.supports('synonyms')).toBe(true);
    expect(v310.supports('context')).toBe(false);
    expect(v310.supports('propertyEnum')).toBe(false);
    expect(v310.supports('relationships')).toBe(true);
    expect(v310.supports('teamObject')).toBe(true);
    expect(v302.supports('relationships')).toBe(false);
    expect(v302.supports('teamObject')).toBe(false);
    expect(v302.supports('authoritativeDefinitions')).toBe(true);
    expect(v300.supports('authoritativeDefinitions')).toBe(false);

    expect(v320.statusRequired).toBe(false);
    expect(v310.statusRequired).toBe(true);
    expect(v320.qualityMetrics).toContain('nullValues');
    expect(v320.qualityTypes).toEqual(expect.arrayContaining(['text', 'library', 'sql', 'custom']));
  });

  it('resolves server connection fields and logical type options from $ref branches', () => {
    const meta = getSchemaMeta('v3.2.0');
    const fields = meta.serverFields('postgres');
    expect(fields.map((field) => field.name)).toEqual(expect.arrayContaining(['host', 'port', 'database', 'schema']));
    expect(fields.find((field) => field.name === 'port')?.type).toBe('integer');
    expect(meta.serverFields('postgresql').map((field) => field.name)).toContain('host');
    expect(meta.logicalTypeOptionFields('string')).toEqual(expect.arrayContaining(['minLength', 'maxLength', 'pattern', 'format']));
    expect(meta.logicalTypeOptions('vector').map((field) => field.name)).toEqual(
      expect.arrayContaining(['dimensions', 'elementType', 'distanceMetric']),
    );
    expect(meta.serverTypes.length).toBeGreaterThan(20);
  });

  it('does not throw for the legacy schema', () => {
    const legacy = getSchemaMeta('v2.2.2');
    expect(legacy.isV3).toBe(false);
    expect(legacy.supports('relationships')).toBe(false);
  });
});
