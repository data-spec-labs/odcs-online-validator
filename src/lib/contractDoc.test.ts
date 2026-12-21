import { describe, expect, it } from 'vitest';
import { editContract, prepareLoadedContract } from './contractDoc';
import { parseContract } from './parse';

const yaml = `# header
apiVersion: v3.2.0 # keep
kind: DataContract
id: abc
version: 1.0.0
tags:
  - finance # a
  - payments
`;

describe('editContract', () => {
  it('sets a key without dropping YAML comments', () => {
    const next = editContract(yaml, 'yaml', { op: 'set', path: ['name'], value: 'orders' });
    expect(next).toContain('# header');
    expect(next).toContain('apiVersion: v3.2.0 # keep');
    expect(next).toContain('name: orders');
    expect(next).toContain('- finance # a');
  });

  it('deletes an optional empty string and keeps required keys when asked', () => {
    const cleared = editContract(yaml, 'yaml', { op: 'set', path: ['kind'], value: '' });
    expect(cleared).not.toMatch(/^kind:/m);
    const kept = editContract(yaml, 'yaml', {
      op: 'set',
      path: ['id'],
      value: '',
      deleteIfEmpty: false,
    });
    expect(kept).toContain('id: ""');
  });

  it('appends and reorders YAML sequences', () => {
    const appended = editContract(yaml, 'yaml', { op: 'append', path: ['tags'], value: 'pii' });
    expect(appended).toContain('- pii');
    const moved = editContract(appended, 'yaml', { op: 'move', path: ['tags'], from: 0, to: 2 });
    const tags = parseContract(moved);
    expect(tags.ok && tags.data).toBeTruthy();
    if (tags.ok && tags.data && typeof tags.data === 'object') {
      expect((tags.data as { tags: string[] }).tags).toEqual(['payments', 'pii', 'finance']);
    }
  });

  it('round-trips JSON edits without dropping sibling keys', () => {
    const original = JSON.stringify({ apiVersion: 'v3.2.0', id: 'abc', extra: { keep: true } });
    const next = editContract(original, 'json', { op: 'set', path: ['name'], value: 'orders' });
    const parsed = JSON.parse(next) as { name: string; extra: { keep: boolean }; id: string };
    expect(parsed.name).toBe('orders');
    expect(parsed.id).toBe('abc');
    expect(parsed.extra.keep).toBe(true);
    const removed = editContract(next, 'json', { op: 'set', path: ['name'], value: '' });
    expect(JSON.parse(removed)).not.toHaveProperty('name');
  });
});

describe('prepareLoadedContract', () => {
  it('leaves commented YAML unchanged', () => {
    expect(prepareLoadedContract(yaml)).toBe(yaml);
  });

  it('pretty-prints minified JSON', () => {
    const pretty = prepareLoadedContract('{"apiVersion":"v3.2.0","kind":"DataContract"}');
    expect(pretty).toContain('\n');
    expect(pretty).toContain('"kind"');
  });
});
