import { describe, expect, it } from 'vitest';
import { EXAMPLE_FULL, EXAMPLE_INVALID, EXAMPLE_MINIMAL } from '../components/examples';
import { parseContract } from './parse';
import { buildErrorIndex, effectivePointer } from './errorIndex';
import type { ValidationError } from './validate';
import { validateContract } from './validate';

function err(partial: Partial<ValidationError> & Pick<ValidationError, 'pointer' | 'keyword'>): ValidationError {
  return {
    path: partial.path ?? '(root)',
    message: partial.message ?? 'nope',
    keyword: partial.keyword,
    pointer: partial.pointer,
    key: partial.key,
    params: partial.params,
  };
}

describe('errorIndex', () => {
  const errors = [
    err({ keyword: 'required', pointer: [], key: 'id', path: 'id' }),
    err({ keyword: 'additionalProperties', pointer: [], key: 'extra', path: 'extra' }),
    err({ keyword: 'type', pointer: ['schema', 0, 'name'], path: 'schema[0].name' }),
    err({ keyword: 'required', pointer: ['servers', 0], key: 'type', path: 'servers[0].type' }),
  ];
  const index = buildErrorIndex(errors);

  it('points required and additionalProperties errors at the offending key', () => {
    expect(effectivePointer(errors[0])).toEqual(['id']);
    expect(effectivePointer(errors[1])).toEqual(['extra']);
    expect(index.errorsAt(['id'])).toHaveLength(1);
    expect(index.errorsAt(['schema', 0, 'name'])).toHaveLength(1);
    expect(index.errorsAt(['servers', 0, 'type'])).toHaveLength(1);
    expect(index.errorsAt(['servers', 0])).toHaveLength(0);
  });

  it('counts errors under a section and a nested pointer', () => {
    expect(index.countForSection('fundamentals')).toBe(2);
    expect(index.countForSection('schema')).toBe(1);
    expect(index.countForSection('servers')).toBe(1);
    expect(index.countUnder(['schema'])).toBe(1);
    expect(index.countUnder(['schema', 0])).toBe(1);
    expect(index.countUnder(['servers'])).toBe(1);
  });
});

describe('bundled examples', () => {
  it('accepts the minimal and full examples and rejects the broken one', () => {
    for (const sample of [EXAMPLE_MINIMAL, EXAMPLE_FULL]) {
      const parsed = parseContract(sample);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) return;
      const result = validateContract(parsed.data, 'v3.2.0');
      expect(result.errors.map((error) => `${error.path}: ${error.message}`)).toEqual([]);
    }
    const broken = parseContract(EXAMPLE_INVALID);
    expect(broken.ok).toBe(true);
    if (!broken.ok) return;
    expect(validateContract(broken.data, 'v3.2.0').valid).toBe(false);
  });
});

describe('validateContract pointers', () => {
  it('reports the missing key on a required error', () => {
    const result = validateContract(
      { apiVersion: 'v3.2.0', kind: 'DataContract', name: 'x', version: '1.0.0' },
      'v3.2.0',
    );
    const missing = result.errors.find((error) => error.keyword === 'required' && error.key === 'id');
    expect(missing).toBeTruthy();
    expect(missing?.pointer).toEqual([]);
    expect(effectivePointer(missing!)).toEqual(['id']);
  });
});
