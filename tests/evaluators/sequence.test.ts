import { describe, it, expect } from 'vitest';
import { evaluateSequence } from '../../src/evaluators/sequence';
import type { ToolCall, ExpectedToolCall } from '../../src/types';

describe('evaluateSequence', () => {
  it('identical sequences - perfect score', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },
      { tool: 'read_file', parameters: {} },
      { tool: 'write_file', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
      { tool: 'write_file' },
    ];

    const result = evaluateSequence(actual, expected);

    expect(result.lcsLength).toBe(3);
    expect(result.expectedLength).toBe(3);
    expect(result.actualLength).toBe(3);
    expect(result.score).toBe(1);
    expect(result.expectedSequence).toEqual(['search', 'read_file', 'write_file']);
    expect(result.actualSequence).toEqual(['search', 'read_file', 'write_file']);
  });

  it('completely different sequences - score 0', () => {
    const actual: ToolCall[] = [
      { tool: 'delete_file', parameters: {} },
      { tool: 'list_dir', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
    ];

    const result = evaluateSequence(actual, expected);

    expect(result.lcsLength).toBe(0);
    expect(result.score).toBe(0);
  });

  it('subsequence present - partial credit', () => {
    // actual contains expected as a subsequence
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },
      { tool: 'filter', parameters: {} },
      { tool: 'read_file', parameters: {} },
      { tool: 'write_file', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
      { tool: 'write_file' },
    ];

    const result = evaluateSequence(actual, expected);

    // LCS = [search, read_file, write_file] = 3
    expect(result.lcsLength).toBe(3);
    // score = 3 / max(3, 4) = 3/4
    expect(result.score).toBeCloseTo(3 / 4);
  });

  it('reversed order - LCS is 1 (only individual elements match)', () => {
    const actual: ToolCall[] = [
      { tool: 'write_file', parameters: {} },
      { tool: 'read_file', parameters: {} },
      { tool: 'search', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
      { tool: 'write_file' },
    ];

    const result = evaluateSequence(actual, expected);

    // LCS of [write_file, read_file, search] and [search, read_file, write_file]
    // is [read_file] = 1 (only middle element in common as subsequence)
    expect(result.lcsLength).toBe(1);
    expect(result.score).toBeCloseTo(1 / 3);
  });

  it('empty sequences - both empty yields perfect score', () => {
    const result = evaluateSequence([], []);

    expect(result.lcsLength).toBe(0);
    expect(result.expectedLength).toBe(0);
    expect(result.actualLength).toBe(0);
    expect(result.score).toBe(1);
    expect(result.expectedSequence).toEqual([]);
    expect(result.actualSequence).toEqual([]);
  });

  it('empty actual, non-empty expected - score 0', () => {
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
    ];

    const result = evaluateSequence([], expected);

    expect(result.lcsLength).toBe(0);
    expect(result.expectedLength).toBe(2);
    expect(result.actualLength).toBe(0);
    expect(result.score).toBe(0);
  });

  it('non-empty actual, empty expected - score 0', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },
    ];

    const result = evaluateSequence(actual, []);

    expect(result.lcsLength).toBe(0);
    expect(result.expectedLength).toBe(0);
    expect(result.actualLength).toBe(1);
    // score = 0 / max(0, 1) = 0
    expect(result.score).toBe(0);
  });

  it('single element - matching', () => {
    const actual: ToolCall[] = [{ tool: 'ping', parameters: {} }];
    const expected: ExpectedToolCall[] = [{ tool: 'ping' }];

    const result = evaluateSequence(actual, expected);

    expect(result.lcsLength).toBe(1);
    expect(result.score).toBe(1);
  });

  it('single element - not matching', () => {
    const actual: ToolCall[] = [{ tool: 'ping', parameters: {} }];
    const expected: ExpectedToolCall[] = [{ tool: 'pong' }];

    const result = evaluateSequence(actual, expected);

    expect(result.lcsLength).toBe(0);
    expect(result.score).toBe(0);
  });

  it('more actual than expected - score penalised by max length', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },
      { tool: 'search', parameters: {} },
      { tool: 'search', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
    ];

    const result = evaluateSequence(actual, expected);

    // LCS = 1, max(1, 3) = 3
    expect(result.lcsLength).toBe(1);
    expect(result.score).toBeCloseTo(1 / 3);
  });

  it('sequence metadata is returned correctly', () => {
    const actual: ToolCall[] = [
      { tool: 'a', parameters: {} },
      { tool: 'b', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'a' },
      { tool: 'c' },
    ];

    const result = evaluateSequence(actual, expected);

    expect(result.expectedSequence).toEqual(['a', 'c']);
    expect(result.actualSequence).toEqual(['a', 'b']);
    expect(result.expectedLength).toBe(2);
    expect(result.actualLength).toBe(2);
    expect(result.lcsLength).toBe(1); // only 'a' matches
    expect(result.score).toBeCloseTo(0.5);
  });
});
