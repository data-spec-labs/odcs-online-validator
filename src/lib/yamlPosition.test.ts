import { describe, expect, it } from 'vitest';
import { lineOfPointer, rangeForPointer, yamlHasComments } from './yamlPosition';

const text = `apiVersion: v3.2.0
name: orders
schema:
  - name: payments
`;

describe('yamlPosition', () => {
  it('maps a pointer to the source line', () => {
    expect(yamlHasComments(text)).toBe(false);
    expect(yamlHasComments('# note\nname: orders\n')).toBe(true);
    expect(lineOfPointer(text, ['name'])).toBe(2);
    const range = rangeForPointer(text, ['schema', 0, 'name']);
    expect(range).not.toBeNull();
    expect(text.slice(range!.from, range!.to)).toContain('payments');
  });

  it('falls back to the parent when the key is missing', () => {
    const range = rangeForPointer(text, ['name', 'missing']);
    expect(range).not.toBeNull();
    expect(text.slice(range!.from, range!.to)).toContain('orders');
  });
});
