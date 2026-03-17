import { describe, it, expect } from 'vitest';
import { evaluateSelection } from '../../src/evaluators/selection';
import type { ToolCall, ExpectedToolCall } from '../../src/types';

describe('evaluateSelection', () => {
  it('all correct selections', () => {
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

    const result = evaluateSelection(actual, expected);

    expect(result.correct).toBe(3);
    expect(result.total).toBe(3);
    expect(result.accuracy).toBe(1);
    expect(result.mismatches).toHaveLength(0);
  });

  it('all wrong selections', () => {
    const actual: ToolCall[] = [
      { tool: 'delete_file', parameters: {} },
      { tool: 'list_dir', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
    ];

    const result = evaluateSelection(actual, expected);

    expect(result.correct).toBe(0);
    expect(result.total).toBe(2);
    expect(result.accuracy).toBe(0);
    expect(result.mismatches).toHaveLength(2);
    expect(result.mismatches[0]).toEqual({ expected: 'search', actual: 'delete_file', index: 0 });
    expect(result.mismatches[1]).toEqual({ expected: 'read_file', actual: 'list_dir', index: 1 });
  });

  it('partial correct selections', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },   // correct
      { tool: 'list_dir', parameters: {} }, // wrong
      { tool: 'write_file', parameters: {} }, // correct
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
      { tool: 'write_file' },
    ];

    const result = evaluateSelection(actual, expected);

    expect(result.correct).toBe(2);
    expect(result.total).toBe(3);
    expect(result.accuracy).toBeCloseTo(2 / 3);
    expect(result.mismatches).toHaveLength(1);
    expect(result.mismatches[0]).toEqual({ expected: 'read_file', actual: 'list_dir', index: 1 });
  });

  it('more actual than expected - extra actuals are ignored', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },
      { tool: 'read_file', parameters: {} },
      { tool: 'extra_tool', parameters: {} }, // beyond expected length
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
    ];

    const result = evaluateSelection(actual, expected);

    // Comparison is positional up to expected.length
    expect(result.correct).toBe(2);
    expect(result.total).toBe(2);
    expect(result.accuracy).toBe(1);
    expect(result.mismatches).toHaveLength(0);
  });

  it('fewer actual than expected - missing positions count as null mismatches', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
      { tool: 'write_file' },
    ];

    const result = evaluateSelection(actual, expected);

    expect(result.correct).toBe(1);
    expect(result.total).toBe(3);
    expect(result.accuracy).toBeCloseTo(1 / 3);
    expect(result.mismatches).toHaveLength(2);
    expect(result.mismatches[0]).toEqual({ expected: 'read_file', actual: null, index: 1 });
    expect(result.mismatches[1]).toEqual({ expected: 'write_file', actual: null, index: 2 });
  });

  it('empty arrays - vacuously correct', () => {
    const result = evaluateSelection([], []);

    expect(result.correct).toBe(0);
    expect(result.total).toBe(0);
    expect(result.accuracy).toBe(1);
    expect(result.mismatches).toHaveLength(0);
  });

  it('empty actual with non-empty expected - all mismatches as null', () => {
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
    ];

    const result = evaluateSelection([], expected);

    expect(result.correct).toBe(0);
    expect(result.total).toBe(2);
    expect(result.accuracy).toBe(0);
    expect(result.mismatches).toHaveLength(2);
    expect(result.mismatches[0].actual).toBeNull();
    expect(result.mismatches[1].actual).toBeNull();
  });

  it('single element - correct', () => {
    const actual: ToolCall[] = [{ tool: 'get_weather', parameters: {} }];
    const expected: ExpectedToolCall[] = [{ tool: 'get_weather' }];

    const result = evaluateSelection(actual, expected);

    expect(result.correct).toBe(1);
    expect(result.accuracy).toBe(1);
    expect(result.mismatches).toHaveLength(0);
  });
});
