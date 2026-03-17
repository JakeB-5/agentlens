import { describe, it, expect } from 'vitest';
import { evaluateInvocation } from '../../src/evaluators/invocation';
import type { ToolCall, ExpectedToolCall } from '../../src/types';

describe('evaluateInvocation', () => {
  it('perfect match - all tools called correctly', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'test' } },
      { tool: 'read_file', parameters: { path: '/tmp/foo' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
    ];

    const result = evaluateInvocation(actual, expected);

    expect(result.truePositives).toBe(2);
    expect(result.falsePositives).toBe(0);
    expect(result.falseNegatives).toBe(0);
    expect(result.precision).toBe(1);
    expect(result.recall).toBe(1);
    expect(result.f1).toBe(1);
  });

  it('all false positives - extra tool calls with no expected', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },
      { tool: 'write_file', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [];

    const result = evaluateInvocation(actual, expected);

    expect(result.truePositives).toBe(0);
    expect(result.falsePositives).toBe(2);
    expect(result.falseNegatives).toBe(0);
    // precision: TP/(TP+FP) = 0/2 = 0
    expect(result.precision).toBe(0);
    // recall: nothing expected -> 1
    expect(result.recall).toBe(1);
    // f1: 2*(0*1)/(0+1) = 0
    expect(result.f1).toBe(0);
  });

  it('all false negatives - missing tool calls', () => {
    const actual: ToolCall[] = [];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' },
    ];

    const result = evaluateInvocation(actual, expected);

    expect(result.truePositives).toBe(0);
    expect(result.falsePositives).toBe(0);
    expect(result.falseNegatives).toBe(2);
    // precision: no actual calls -> 1
    expect(result.precision).toBe(1);
    // recall: TP/(TP+FN) = 0/2 = 0
    expect(result.recall).toBe(0);
    expect(result.f1).toBe(0);
  });

  it('mixed TP/FP/FN', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },
      { tool: 'delete_file', parameters: {} }, // extra - FP
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'read_file' }, // missing - FN
    ];

    const result = evaluateInvocation(actual, expected);

    expect(result.truePositives).toBe(1);
    expect(result.falsePositives).toBe(1);
    expect(result.falseNegatives).toBe(1);
    expect(result.precision).toBeCloseTo(0.5);
    expect(result.recall).toBeCloseTo(0.5);
    expect(result.f1).toBeCloseTo(0.5);
  });

  it('empty arrays - both actual and expected are empty', () => {
    const result = evaluateInvocation([], []);

    expect(result.truePositives).toBe(0);
    expect(result.falsePositives).toBe(0);
    expect(result.falseNegatives).toBe(0);
    // vacuously perfect
    expect(result.precision).toBe(1);
    expect(result.recall).toBe(1);
    expect(result.f1).toBe(1);
  });

  it('duplicate tool names - each consumed at most once', () => {
    // actual calls search twice, expected calls search twice
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'a' } },
      { tool: 'search', parameters: { query: 'b' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'search' },
    ];

    const result = evaluateInvocation(actual, expected);

    expect(result.truePositives).toBe(2);
    expect(result.falsePositives).toBe(0);
    expect(result.falseNegatives).toBe(0);
    expect(result.f1).toBe(1);
  });

  it('duplicate tool names - more actual than expected duplicates', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: {} },
      { tool: 'search', parameters: {} },
      { tool: 'search', parameters: {} }, // one extra
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search' },
      { tool: 'search' },
    ];

    const result = evaluateInvocation(actual, expected);

    expect(result.truePositives).toBe(2);
    expect(result.falsePositives).toBe(1);
    expect(result.falseNegatives).toBe(0);
    expect(result.precision).toBeCloseTo(2 / 3);
    expect(result.recall).toBe(1);
  });

  it('single tool - correct call', () => {
    const actual: ToolCall[] = [{ tool: 'get_weather', parameters: { city: 'Seoul' } }];
    const expected: ExpectedToolCall[] = [{ tool: 'get_weather' }];

    const result = evaluateInvocation(actual, expected);

    expect(result.truePositives).toBe(1);
    expect(result.f1).toBe(1);
  });

  it('single tool - wrong tool called', () => {
    const actual: ToolCall[] = [{ tool: 'get_news', parameters: {} }];
    const expected: ExpectedToolCall[] = [{ tool: 'get_weather' }];

    const result = evaluateInvocation(actual, expected);

    expect(result.truePositives).toBe(0);
    expect(result.falsePositives).toBe(1);
    expect(result.falseNegatives).toBe(1);
    expect(result.precision).toBe(0);
    expect(result.recall).toBe(0);
    expect(result.f1).toBe(0);
  });
});
